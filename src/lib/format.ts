const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
export const num = (v: number | null | undefined) => inr.format(Number(v ?? 0));
export const npr = (v: number | null | undefined) => `${Number(v) < 0 ? '-' : ''}NPR ${inr.format(Math.abs(Number(v ?? 0)))}`;
export const money = (v: number | null | undefined) => (v === null || v === undefined ? '—' : npr(v));
export const parseMoney = (s: string | number | null | undefined) => Number(String(s ?? '').replace(/,/g, '')) || 0;
export const pct = (v: number, d = 1) => `${Number.isFinite(v) ? v.toFixed(d).replace(/\.0$/, '') : 0}%`;
/** 2480000 → 24.80L */
export const lakh = (v: number) => (Math.abs(v) >= 100000 ? `${(v / 100000).toFixed(2)}L` : num(Math.round(v)));

const D = new Intl.DateTimeFormat('en-US', { month: 'short', day: '2-digit', year: 'numeric', timeZone: 'UTC' });
const DS = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'Asia/Kathmandu' });
const T = new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kathmandu' });
const ISO = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kathmandu' });

/** Calendar date as YYYY-MM-DD in Nepal time. */
export const isoDay = (d: Date | string | number = new Date()) => ISO.format(new Date(d));
export const today = () => isoDay();
/** "2026-12-10" or a timestamp → Dec 10, 2026 */
export const date = (v: string | null | undefined) => (v ? D.format(new Date(`${v.length > 10 ? isoDay(v) : v}T00:00:00Z`)) : '—');
export const shortDay = (v: string | null | undefined) => (v ? DS.format(new Date(v.length > 10 ? v : `${v}T06:00:00Z`)) : '');
export const dateTime = (v: string | null | undefined) => (v ? `${DS.format(new Date(v))}, ${T.format(new Date(v))}` : '—');
export const ago = (v: string) => {
  const m = Math.round((Date.now() - new Date(v).getTime()) / 60000);
  if (m < 1) return 'Just now';
  if (m < 60) return `${m} min ago`;
  if (m < 1440) return `${Math.floor(m / 60)} h ago`;
  return date(v);
};
export const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
export const monthName = (ym: string) => new Date(`${ym}-01T00:00:00Z`).toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
export const sum = <T>(a: T[], f: (x: T) => number | null | undefined) => a.reduce((s, x) => s + Number(f(x) ?? 0), 0);
