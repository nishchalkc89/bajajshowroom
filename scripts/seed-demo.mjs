// DEMO DATA for the local database only. Nothing here is ever sent to a real Supabase project.
// It goes through the same ml_* functions as the app, then back-dates the automatic timestamps.
import fs from 'node:fs';
import path from 'node:path';
import { rpc, putFile, root } from './local-supabase.mjs';

export const DEMO_USERS = [
  ['owner', 'Nishchal KC', 'owner-demo-1'],
  ['ghorahi', 'Ghorahi Admin', 'ghorahi-demo-1'],
  ['tulsipur', 'Tulsipur Admin', 'tulsipur-demo-1'],
];

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const pick = (a) => a[Math.floor(rnd() * a.length)];
const between = (a, b) => a + rnd() * (b - a);
const round = (v, to = 500) => Math.round(v / to) * to;

const DAY = 86400000;
const now = Date.now();
const iso = (daysAgo) => new Date(now - daysAgo * DAY + 5.75 * 3600000).toISOString().slice(0, 10);

const MODELS = [
  ['Bajaj', 'Pulsar 220F', 220, 150000], ['Bajaj', 'NS 200', 200, 130000], ['Bajaj', 'Dominar 400', 373, 235000], ['Bajaj', 'Avenger 220', 220, 112000],
  ['Bajaj', 'Pulsar NS 160', 160, 122000], ['Bajaj', 'Discover 125', 125, 76000], ['Bajaj', 'Platina 110', 110, 66000], ['Honda', 'Hornet 160R', 160, 178000],
  ['TVS', 'Apache RTR', 160, 146000], ['Yamaha', 'FZ V3', 149, 184000], ['Honda', 'Shine 125', 125, 98000], ['Hero', 'Splendor Plus', 97, 72000],
];
const COLORS = ['Black', 'Blue', 'Red', 'Grey', 'White', 'Blue & Black'];
const SELLERS = ['Ramesh Thapa', 'Suman Oli', 'Kiran Bista', 'Prakash Karki', 'Bikash Magar', 'Dipak Chaudhary', 'Anil Budhathoki', 'Gopal Dangi', 'Hari Pun', 'Sagar Gharti'];
const BUYERS = ['Bikash Thapa', 'Suman Rokaya', 'Ramesh Bista', 'Aarav Sharma', 'Prabin Karki', 'Nabin Basnet', 'Roshan Pariyar', 'Santosh Khadka', 'Milan Regmi', 'Umesh Gautam', 'Kamal Acharya', 'Rajan Dahal'];
const WORK = [[1, 'Engine service & tuning', 8500], [2, 'Paint & body work', 12000], [3, 'Chain & sprocket set', 6500], [4, 'Wiring and headlight repair', 4200], [5, 'Battery replacement', 5500], [6, 'Tyre replacement', 7800], [7, 'General service & cleaning', 3500], [8, 'Workshop labour', 2500], [9, 'Pickup transport', 1500], [10, 'Number plate and polish', 1200]];
const phone = (i) => `98${String(41234567 + i * 137911).slice(0, 8)}`;

export async function seedDemo(db) {
  await db.query(`select ml_private.create_owner($1, null, $2, $3)`, [DEMO_USERS[0][0], DEMO_USERS[0][2], DEMO_USERS[0][1]]);
  const owner = (await db.query(`select id from public.profiles where username = 'owner'`)).rows[0].id;
  const O = (fn, p) => rpc(db, owner, fn, p);
  const admin = {};
  for (const [i, [username, full_name, password]] of DEMO_USERS.slice(1).entries()) admin[i + 1] = (await O('ml_save_user', { username, full_name, password, role: 'branch_admin', branch_id: i + 1 })).id;
  await O('ml_save_branch', { id: 1, code: 'GH', name: 'Ghorahi', address: 'Dang, Nepal', phone: '9841234567' });
  await O('ml_save_branch', { id: 2, code: 'TU', name: 'Tulsipur', address: 'Dang, Nepal', phone: '9847654321' });

  const photo = (f) => fs.readFileSync(path.join(root, 'demo', 'photos', f));
  const avatar = `avatars/${owner}/demo-owner.jpg`;
  await putFile(db, owner, avatar, photo('owner.jpg'), 'image/jpeg');
  await O('ml_update_my_profile', { full_name: 'Nishchal KC', avatar_path: avatar });
  const docs = async (branch, n, files) => {
    const out = [];
    for (const [kind, f] of files) {
      const p = `${branch}/bikes/demo-${n}-${f}`;
      await putFile(db, owner, p, photo(f), 'image/jpeg');
      out.push({ kind, name: f, path: p, mime: 'image/jpeg', size: photo(f).length });
    }
    return out;
  };

  // [model index, reg, branch, price, sale target, status, bought N days ago, colour]
  const featured = [
    [0, 'Lu 45 Pa 1234', 1, 145000, 190000, 'ready_for_sale', 9, 'Blue & Black', [[1, 'Engine service & tuning', 10000, 7], [2, 'Paint & body work', 12000, 5]]],
    [1, 'Ra 12 Pa 5678', 2, 125000, 165000, 'under_repair', 11, 'Blue', [[2, 'Left side panel paint', 12000, 8], [3, 'Clutch plate set', 6500, 8]]],
    [2, 'Lu 46 Pa 9012', 1, 230000, 295000, 'in_stock', 14, 'Red', []],
    [3, 'Ra 10 Pa 3344', 2, 110000, 145000, 'sold', 18, 'Black', [[5, 'Battery replacement', 9000, 13], [7, 'Servicing', 6000, 13]]],
    [4, 'Lu 49 Pa 7789', 1, 120000, 160000, 'ready_for_sale', 21, 'Blue', [[3, 'Chain & sprocket set', 16500, 19]]],
    [5, 'Ra 11 Pa 4455', 2, 75000, 105000, 'in_stock', 24, 'White', []],
    [6, 'Lu 48 Pa 2233', 1, 65000, 90000, 'under_repair', 27, 'Red', [[7, 'General service & cleaning', 5500, 20], [10, 'Number plate', 3000, 20]]],
  ];
  const plan = [];
  for (let i = 0; i < 104; i++) {
    const m = Math.floor(rnd() * MODELS.length);
    const ago = Math.round(28 + (1 - Math.sqrt(rnd())) * 210);
    const price = round(MODELS[m][3] * between(0.85, 1.12));
    const n = Math.floor(between(1, 4));
    const work = Array.from({ length: n }, () => { const w = pick(WORK); return [w[0], w[1], round(w[2] * between(0.8, 1.4), 100), Math.max(ago - Math.ceil(between(1, 9)), 0)]; });
    const spent = work.reduce((s, w) => s + w[2], 0);
    const left = i < 36;
    plan.push([m, `${pick(['Lu', 'Ra', 'Ba', 'Bhe'])} ${10 + (i % 80)} Pa ${1500 + i * 71}`, rnd() < 0.55 ? 1 : 2, price, round((price + spent) * between(1.08, 1.2), 1000), left ? pick(['in_stock', 'under_repair', 'ready_for_sale', 'ready_for_sale']) : 'sold', left ? Math.min(ago, 95) : ago, pick(COLORS), left ? work.map((w) => [w[0], w[1], w[2], Math.max(Math.min(ago, 95) - 6, 0)]) : work]);
  }
  plan.sort((a, b) => b[6] - a[6]);
  plan.push(...featured.reverse());

  const cycles = [];
  for (const [i, [m, reg, b, price, target, status, ago, color, work]] of plan.entries()) {
    const [brand, model, cc] = MODELS[m];
    const s = SELLERS[Math.floor(rnd() * rnd() * SELLERS.length)];
    const f = i - (plan.length - featured.length);
    const files = f < 0 ? [] : f === featured.length - 1 ? [['photo', 'side.jpg'], ['photo', 'rear.jpg'], ['photo', 'front.jpg'], ['photo', 'meter.jpg'], ['photo', 'tail.jpg']] : [['photo', `thumb${featured.length - f}.jpg`]];
    const first = f === featured.length - 1;
    const r = await O('ml_register_purchase', {
      branch_id: b, price, purchase_date: iso(ago), method: pick(['Cash', 'Cash', 'Bank', 'eSewa']), expected_price: target,
      seller: { name: first ? 'Ramesh Thapa' : s, phone: phone(SELLERS.indexOf(first ? 'Ramesh Thapa' : s)), address: pick(['Tulsipur, Dang', 'Ghorahi, Dang', 'Lamahi, Dang']), citizenship_no: '12-01-74-00000' },
      bike: { brand, model, cc, registration_no: reg, engine_no: first ? 'DXXLCA67890' : `DEMOENG${10000 + i}`, chassis_no: first ? 'MD2A36FY0LCA12345' : `DEMOCHS${200000 + i}`, year: first ? 2020 : 2016 + Math.floor(rnd() * 9), color, odometer: round(between(8000, 52000), 100), condition: status === 'under_repair' ? 'average' : 'good', note: first ? 'Bike is in good condition and ready for sale.' : '' },
      due_date: iso(-Math.round(between(3, 20))),
      payments: first ? [{ amount: 50000, paid_on: iso(ago), method: 'Cash', note: 'Initial advance' }] : ago < 30 && rnd() < 0.5 ? [{ amount: round(price * 0.6), paid_on: iso(ago), method: 'Cash', note: 'Advance' }] : [{ amount: price, paid_on: iso(ago), method: 'Cash' }],
      documents: await docs(b, i, files),
    });
    for (const [category_id, description, amount, d] of work) await O('ml_save_bike_expense', { cycle_id: r.cycle_id, category_id, description, amount, expense_date: iso(d), supplier: pick(['Dang Auto Works', 'Rapti Motors', 'City Spare Parts', '']) });
    if (status !== 'sold') await O('ml_set_bike_status', { cycle_id: r.cycle_id, status });
    else {
      await O('ml_set_bike_status', { cycle_id: r.cycle_id, status: 'ready_for_sale' });
      const soldAgo = reg === 'Ra 10 Pa 3344' ? 7 : Math.max(0, Math.round(ago - between(8, 42)));
      const by = Math.floor(rnd() * BUYERS.length);
      const part = soldAgo < 40 && rnd() < 0.3 || reg === 'Ra 10 Pa 3344';
      const emi = part && (reg === 'Ra 10 Pa 3344' || rnd() < 0.5);
      await O('ml_record_sale', { cycle_id: r.cycle_id, price: target, discount: rnd() < 0.2 ? 1000 : 0, sale_costs: rnd() < 0.3 ? 1500 : 0, sale_date: iso(soldAgo), method: pick(['Cash', 'Bank']), received: part ? round(target * (emi ? 0.3 : 0.6)) : null, due_date: part && !emi ? iso(Math.min(soldAgo, Math.round(between(-25, 6)))) : null, emi: part && emi ? { count: 4, every: 'month', start: iso(Math.min(soldAgo, soldAgo - 30)) } : null, buyer: { name: BUYERS[by], phone: phone(40 + by), address: 'Dang, Nepal' } });
      await db.query(`update public.inventory_cycles set sold_at = $2::date + time '13:00' where id = $1`, [r.cycle_id, iso(soldAgo)]);
      cycles.push({ ...r, b, sold: true });
      continue;
    }
    cycles.push({ ...r, b, status });
  }

  for (let month = 0; month < 8; month++) {
    for (const b of [1, 2]) {
      const base = month * 30 + 3;
      for (const [category_id, amount, description, payee] of [[1, b === 1 ? 16000 : 14000, 'Monthly shop rent', 'Building owner'], [2, b === 1 ? 14000 : 11000, 'Staff salary', 'Workshop staff'], [3, round(between(2500, 4200), 100), 'Electricity bill', 'NEA'], [4, 1500, 'Internet bill', 'WorldLink'], [5, round(between(4000, 7000), 100), 'Fuel and transport', ''], [10, b === 1 ? 22000 : 18000, 'Owner personal withdrawal', 'Owner'], [pick([6, 7, 8, 9]), round(between(2000, 6000), 100), 'Monthly shop supplies', '']])
        await O('ml_save_general_expense', { branch_id: b, category_id, amount, description, payee, expense_date: iso(base + Math.floor(rnd() * 12)), method: pick(['Cash', 'Bank']), paid: month === 0 && category_id === 1 ? amount / 2 : null });
    }
  }

  const open = cycles.filter((c) => !c.sold).slice(0, 9);
  const steps = [['approve', 'dispatch', 'receive'], ['approve', 'dispatch', 'receive'], ['approve', 'dispatch'], ['approve', 'dispatch'], [], [], ['approve'], ['reject'], ['approve', 'dispatch', 'receive']];
  for (const [i, c] of open.entries()) {
    const at = 14 - i;
    const t = await O('ml_create_transfer', { cycle_id: c.cycle_id, to_branch_id: 3 - c.b, transfer_date: iso(at), reason: pick(['For Sale (High Demand)', 'For Sale (Better Demand)', 'Repair at Destination']) });
    for (const action of steps[i]) await O('ml_transfer_action', { id: t.id, action, reason: 'Enough stock there already' });
    await db.query(`update public.branch_transfers set requested_at = $2::date + time '04:35', approved_at = case when approved_at is not null then $2::date + time '05:00' end,
      dispatched_at = case when dispatched_at is not null then $2::date + time '07:45' end, received_at = case when received_at is not null then $2::date + time '10:25' end where id = $1`, [t.id, iso(at)]);
  }
  await db.query(`update public.inventory_cycles c set created_at = p.purchase_date + time '06:00', ready_at = case when ready_at is null then null else least(coalesce((select max(expense_date) from public.bike_expenses where cycle_id = c.id), p.purchase_date) + time '10:00', now()) end from public.purchases p where p.cycle_id = c.id`);
  await db.query(`update public.price_history h set changed_at = p.purchase_date + time '06:00' from public.purchases p where p.cycle_id = h.cycle_id and h.kind <> 'final'`);
  await db.query(`update public.price_history h set changed_at = s.sale_date + time '07:00' from public.sales s where s.cycle_id = h.cycle_id and h.kind = 'final'`);
  await db.query(`update public.audit_logs a set created_at = case a.entity
      when 'purchase' then (select purchase_date + time '06:00' from public.purchases where id::text = a.entity_id)
      when 'sale' then (select sale_date + time '07:00' from public.sales where id::text = a.entity_id)
      when 'bike_expense' then (select expense_date + time '08:00' from public.bike_expenses where id::text = a.entity_id)
      when 'general_expense' then (select expense_date + time '08:00' from public.general_expenses where id::text = a.entity_id)
      when 'bike' then (select coalesce(ready_at, created_at) from public.inventory_cycles where id = a.cycle_id)
      else a.created_at end`);
  return `Demo data ready. Sign in: ${DEMO_USERS.map((u) => `${u[0]} / ${u[2]}`).join('   ')}`;
}
