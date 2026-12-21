import { useState } from 'react';
import { date, isoDay, today } from './format';

export type Period = { key: string; from: string; to: string };
const add = (d: string, n: number) => new Date(new Date(`${d}T00:00:00Z`).getTime() + n * 86400000).toISOString().slice(0, 10);
const monthStart = (d: string, back = 0) => {
  const [y, m] = d.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 - back, 1)).toISOString().slice(0, 10);
};
export const PERIODS: [string, string][] = [['today', 'Today'], ['week', 'Last 7 Days'], ['month', 'This Month'], ['last_month', 'Last Month'], ['quarter', 'Last 3 Months'], ['year', 'This Year'], ['all', 'All Time']];
export const makePeriod = (key: string): Period => {
  const t = today();
  if (key === 'today') return { key, from: t, to: t };
  if (key === 'week') return { key, from: add(t, -6), to: t };
  if (key === 'last_month') return { key, from: monthStart(t, 1), to: add(monthStart(t), -1) };
  if (key === 'quarter') return { key, from: monthStart(t, 2), to: t };
  if (key === 'year') return { key, from: `${t.slice(0, 4)}-01-01`, to: t };
  if (key === 'all') return { key, from: '2000-01-01', to: t };
  return { key: 'month', from: monthStart(t), to: t };
};
export const usePeriod = (key = 'month') => useState<Period>(() => makePeriod(key));
export const periodName = (p: Period) => PERIODS.find((x) => x[0] === p.key)?.[1] || 'Custom';
export const periodRange = (p: Period, full = false) => (p.key === 'all' ? 'All records' : p.from === p.to ? date(p.from) : `${date(p.from).replace(/ 0/, ' ').replace(!full && p.from.slice(0, 4) === p.to.slice(0, 4) ? /, \d{4}$/ : '', '')} – ${date(p.to).replace(/ 0/, ' ')}`);
export const within = (d: string | null | undefined, p: Period) => Boolean(d && d >= p.from && d <= p.to);
/** The stretch to compare with: the same days of last month, last year, or the days just before. */
export const previous = (p: Period): Period | null => {
  if (p.key === 'all') return null;
  if (p.key === 'month') {
    const from = monthStart(p.from, 1);
    const end = add(p.from, -1);
    const to = add(from, Number(p.to.slice(8)) - 1);
    return { key: 'prev', from, to: to > end ? end : to };
  }
  if (p.key === 'last_month') return { key: 'prev', from: monthStart(p.from, 1), to: add(p.from, -1) };
  if (p.key === 'year') return { key: 'prev', from: `${Number(p.from.slice(0, 4)) - 1}-01-01`, to: `${Number(p.to.slice(0, 4)) - 1}${p.to.slice(4)}` };
  const days = Math.round((Date.parse(p.to) - Date.parse(p.from)) / 86400000) + 1;
  return { key: 'prev', from: add(p.from, -days), to: add(p.from, -1) };
};
/** The last n months as YYYY-MM, oldest first. */
export const lastMonths = (n: number) => Array.from({ length: n }, (_, i) => monthStart(isoDay(), n - 1 - i).slice(0, 7));
