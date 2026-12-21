import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;
export const configured = Boolean(url && key);
export const supabase = createClient(url || 'http://localhost', key || 'missing', { auth: { storageKey: 'motoledger-auth' } });
export const BUCKET = 'motoledger';

const NETWORK = /failed to fetch|networkerror|load failed/i;
export const friendly = (e: { message?: string; code?: string } | null | undefined) => {
  const m = e?.message || 'Something went wrong.';
  if (NETWORK.test(m)) return 'No connection to the server. Check your internet and try again.';
  if (m === 'Invalid login credentials') return 'Wrong email, username or password.';
  if (e?.code === '23505') return 'That record already exists.';
  return m;
};
export async function rpc<T = any>(fn: string, p?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, p === undefined ? undefined : { p });
  if (error) throw new Error(friendly(error));
  return data as T;
}
