// Local stand-in for Supabase, for development and testing only. Never use it in production:
// it does not verify tokens. It runs real Postgres (PGlite) with supabase/setup.sql and
// imitates the parts of the Supabase API that MotoLedger uses: password sign-in, table
// reads with row-level security, /rpc functions and the private storage bucket.
//
//   npm run local-db     then, in a second terminal:     npm run dev:local
//
//   --demo   fill an empty database with demo records     --fresh   start over
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import busboy from 'busboy';

export const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.LOCAL_SUPABASE_PORT) || 54331;
const DATA = path.join(root, 'data');
const FILES = path.join(DATA, 'files');

export async function openDb(dir) {
  const db = await PGlite.create(dir, { extensions: { pgcrypto } });
  // What Supabase provides out of the box. Like Supabase, new public tables start fully granted,
  // so setup.sql has to take those rights away itself.
  await db.exec(`
    do $$ begin
      if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
      if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
    end $$;
    create schema if not exists extensions; create extension if not exists pgcrypto with schema extensions;
    grant usage on schema public, extensions to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;
    create schema if not exists auth;
    create table if not exists auth.users (
      instance_id uuid, id uuid primary key, aud varchar(255), role varchar(255), email varchar(255) unique,
      encrypted_password varchar(255), email_confirmed_at timestamptz, raw_app_meta_data jsonb, raw_user_meta_data jsonb,
      created_at timestamptz, updated_at timestamptz, confirmation_token varchar(255), email_change varchar(255),
      email_change_token_new varchar(255), recovery_token varchar(255), last_sign_in_at timestamptz);
    create table if not exists auth.identities (
      id uuid primary key, user_id uuid references auth.users(id) on delete cascade, provider_id text, identity_data jsonb,
      provider text, last_sign_in_at timestamptz, created_at timestamptz, updated_at timestamptz);
    create or replace function auth.uid() returns uuid language sql stable as $f$
      select nullif(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub', '')::uuid $f$;
    grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
    create schema if not exists storage;
    create table if not exists storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table if not exists storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets, name text, owner_id text, metadata jsonb, created_at timestamptz default now(), unique (bucket_id, name));
    alter table storage.objects enable row level security;
    grant usage on schema storage to anon, authenticated; grant select, insert, update, delete on storage.objects to anon, authenticated;
  `);
  await db.exec(fs.readFileSync(path.join(root, 'supabase', 'setup.sql'), 'utf8'));
  return db;
}

/** Run fn inside a transaction as a signed-in user (or anon), the way PostgREST does. */
export const as = (db, userId, fn) =>
  db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: userId || '', role: userId ? 'authenticated' : 'anon' })]);
    await tx.query(`set local role ${userId ? 'authenticated' : 'anon'}`);
    return fn(tx);
  });

export const rpc = (db, userId, fn, p = {}) => {
  if (!/^ml_[a-z_]+$/.test(fn)) throw Object.assign(new Error('Unknown function'), { code: 'PGRST202' });
  return as(db, userId, async (tx) => (await tx.query(`select to_jsonb(public.${fn}($1::jsonb)) as r`, [JSON.stringify(p)])).rows[0].r);
};

const ident = (s) => {
  if (!/^[a-z_]+$/.test(s)) throw new Error('Bad identifier');
  return `"${s}"`;
};

/** GET /rest/v1/<table>?col=eq.x&order=id.desc&offset=&limit= */
export const select = (db, userId, table, q = new URLSearchParams()) =>
  as(db, userId, async (tx) => {
    const where = [];
    const args = [];
    for (const [k, v] of q) {
      if (['select', 'order', 'offset', 'limit'].includes(k)) continue;
      if (v.startsWith('eq.')) where.push(`${ident(k)}::text = $${args.push(v.slice(3))}`);
      else throw new Error(`Filter not supported locally: ${k}=${v}`);
    }
    const order = (q.get('order') || '').split(',').filter(Boolean).map((o) => `${ident(o.split('.')[0])} ${o.includes('.desc') ? 'desc' : 'asc'}`);
    const sql = `select coalesce(json_agg(t), '[]')::text as r from (select * from public.${ident(table)} ${where.length ? `where ${where.join(' and ')}` : ''}
      ${order.length ? `order by ${order.join(', ')}` : ''} limit ${Math.min(Number(q.get('limit')) || 1000, 1000)} offset ${Number(q.get('offset')) || 0}) t`;
    return JSON.parse((await tx.query(sql, args)).rows[0].r);
  });

/** Store a file through the same row-level security the real bucket has. */
export async function putFile(db, userId, name, buf, mime) {
  const { rows } = await db.query(`select file_size_limit, allowed_mime_types from storage.buckets where id = 'motoledger'`);
  if (!rows[0].allowed_mime_types.includes(mime)) throw new Error(`mime type ${mime} is not supported`);
  if (buf.length > rows[0].file_size_limit) throw new Error('The object exceeded the maximum allowed size');
  const r = await as(db, userId, (tx) => tx.query(`insert into storage.objects (bucket_id, name, owner_id, metadata) values ('motoledger', $1, $2, $3) returning id`, [name, userId, { mimetype: mime, size: buf.length }]));
  fs.mkdirSync(FILES, { recursive: true });
  fs.writeFileSync(path.join(FILES, r.rows[0].id), buf);
  return r.rows[0].id;
}

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const authUser = (u) => ({ id: u.id, aud: 'authenticated', role: 'authenticated', email: u.email, app_metadata: { provider: 'email' }, user_metadata: {}, created_at: u.created_at });
const makeToken = (user) => {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  return { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: user.id, email: user.email, role: 'authenticated', aud: 'authenticated', exp })}.local`, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: `${user.id}.${crypto.randomBytes(8).toString('hex')}`, user: authUser(user) };
};
const subFrom = (req) => {
  try {
    const p = JSON.parse(Buffer.from((req.headers.authorization || '').replace(/^Bearer\s+/i, '').split('.')[1], 'base64url').toString());
    return p.role === 'authenticated' && p.exp * 1000 > Date.now() ? p.sub : null;
  } catch {
    return null;
  }
};

const readUpload = (req) =>
  new Promise((resolve, reject) => {
    const bb = busboy({ headers: req.headers });
    let out;
    bb.on('file', (_n, stream, info) => {
      const parts = [];
      stream.on('data', (d) => parts.push(d)).on('end', () => (out = { buf: Buffer.concat(parts), mime: info.mimeType }));
    });
    bb.on('close', () => (out ? resolve(out) : reject(new Error('No file')))).on('error', reject);
    req.pipe(bb);
  });

async function main() {
  const dir = path.join(DATA, 'local-pg');
  if (process.argv.includes('--fresh')) fs.rmSync(DATA, { recursive: true, force: true });
  fs.mkdirSync(DATA, { recursive: true });
  const db = await openDb(dir);
  if (process.argv.includes('--demo') && !(await db.query(`select 1 from public.profiles limit 1`)).rows.length) {
    const { seedDemo } = await import('./seed-demo.mjs');
    console.log(await seedDemo(db));
  }
  const signed = new Map();

  const send = (res, status, body) => {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(body === undefined ? '' : JSON.stringify(body));
  };
  http
    .createServer(async (req, res) => {
      res.setHeader('Access-Control-Allow-Origin', req.headers.origin || '*');
      res.setHeader('Access-Control-Allow-Headers', req.headers['access-control-request-headers'] || '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
      if (req.method === 'OPTIONS') return send(res, 204);
      const url = new URL(req.url, 'http://x');
      const sub = subFrom(req);
      let m;
      try {
        if (req.method === 'GET' && (m = url.pathname.match(/^\/storage\/v1\/object\/sign\/motoledger\//))) {
          const f = signed.get(url.searchParams.get('token'));
          if (!f) return send(res, 400, { message: 'Invalid signature' });
          res.writeHead(200, { 'Content-Type': f.mime });
          return fs.createReadStream(path.join(FILES, f.id)).pipe(res);
        }
        if (req.method === 'POST' && (m = url.pathname.match(/^\/storage\/v1\/object\/motoledger\/(.+)$/))) {
          const up = await readUpload(req);
          const name = decodeURIComponent(m[1]);
          const id = await putFile(db, sub, name, up.buf, up.mime);
          return send(res, 200, { Id: id, Key: `motoledger/${name}` });
        }
        let raw = '';
        for await (const c of req) raw += c;
        const body = raw ? JSON.parse(raw) : {};
        if (url.pathname === '/auth/v1/token') {
          const user =
            url.searchParams.get('grant_type') === 'password'
              ? (await db.query(`select * from auth.users where lower(email) = lower($1) and encrypted_password = extensions.crypt($2, encrypted_password)`, [body.email || '', body.password || ''])).rows[0]
              : (await db.query(`select * from auth.users where id::text = $1`, [String(body.refresh_token || '').split('.')[0]])).rows[0];
          return user ? send(res, 200, makeToken(user)) : send(res, 400, { error_code: 'invalid_credentials', code: 400, msg: 'Invalid login credentials' });
        }
        if (url.pathname === '/auth/v1/user') {
          if (!sub) return send(res, 401, { code: 'bad_jwt', msg: 'invalid JWT' });
          if (req.method === 'PUT' && body.password) await db.query(`update auth.users set encrypted_password = extensions.crypt($2, extensions.gen_salt('bf')) where id = $1`, [sub, body.password]);
          const r = await db.query(`select * from auth.users where id = $1`, [sub]);
          return r.rows[0] ? send(res, 200, authUser(r.rows[0])) : send(res, 401, { msg: 'user not found' });
        }
        if (url.pathname === '/auth/v1/recover') return send(res, 200, {}); // no email is sent locally
        if (url.pathname === '/auth/v1/logout') return send(res, 204);
        if ((m = url.pathname.match(/^\/rest\/v1\/rpc\/(\w+)$/))) {
          const args = Object.keys(body);
          if (m[1] === 'ml_session') return send(res, 200, await as(db, sub, async (tx) => (await tx.query('select public.ml_session() as r')).rows[0].r));
          if (args.length !== 1 || args[0] !== 'p') return send(res, 404, { code: 'PGRST202', message: 'Could not find the function' });
          return send(res, 200, await rpc(db, sub, m[1], body.p));
        }
        if (req.method === 'GET' && (m = url.pathname.match(/^\/rest\/v1\/(\w+)$/))) return send(res, 200, await select(db, sub, m[1], url.searchParams));
        if (req.method === 'POST' && url.pathname === '/storage/v1/object/sign/motoledger') {
          const { rows } = await as(db, sub, (tx) => tx.query(`select id, name, metadata from storage.objects where bucket_id = 'motoledger' and name = any($1)`, [body.paths]));
          return send(res, 200, body.paths.map((p) => {
            const f = rows.find((r) => r.name === p);
            if (!f) return { error: 'Either the object does not exist or you do not have access to it', path: p, signedURL: null };
            const token = crypto.randomBytes(12).toString('hex');
            signed.set(token, { id: f.id, mime: f.metadata.mimetype });
            return { error: null, path: p, signedURL: `/object/sign/motoledger/${p}?token=${token}` };
          }));
        }
        send(res, 404, { message: 'Not found' });
      } catch (e) {
        send(res, e.code === '42501' ? 403 : 400, { code: e.code || 'P0001', message: e.message, error: e.message, details: null, hint: null });
      }
    })
    .listen(PORT, '127.0.0.1', () => console.log(`Local Supabase stand-in on http://localhost:${PORT}`));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
