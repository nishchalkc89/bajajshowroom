import { useMemo } from 'react';
import { live, useBranches, useGeneralExpenses, useRows, bikeName, type Bike, type Payment, type Person } from './data';
import { today } from './format';

export type Emi = { emi_count: number | null; emi_every: 'week' | 'month' | null; emi_start: string | null; emi_total: number | null; emi_paid_before: number | null };
export type Installment = { no: number; date: string; amount: number; paid: number; status: 'paid' | 'part' | 'late' | 'due' };
export type Plan = { count: number; every: 'week' | 'month'; each: number; rows: Installment[]; paidCount: number; left: number; next: Installment | null; last: string };

/** Same dates as Postgres: month steps from the first date, the 31st becomes the month's last day. */
export const stepDate = (start: string, k: number, every: 'week' | 'month') => {
  const [y, m, d] = start.split('-').map(Number);
  if (every === 'week') return new Date(Date.UTC(y, m - 1, d + k * 7)).toISOString().slice(0, 10);
  const last = new Date(Date.UTC(y, m - 1 + k + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + k, Math.min(d, last))).toISOString().slice(0, 10);
};

/** The installment schedule of an EMI plan, with what has been paid against each one (oldest first). */
export function emiPlan(e: Emi, paidTotal: number): Plan | null {
  if (!e.emi_count || !e.emi_start || !e.emi_total) return null;
  const count = e.emi_count, every = e.emi_every || 'month', total = Number(e.emi_total);
  const each = Math.round(total / count);
  let rest = paidTotal - Number(e.emi_paid_before || 0);
  const now = today();
  const rows: Installment[] = Array.from({ length: count }, (_, i) => {
    const amount = i === count - 1 ? total - each * (count - 1) : Math.min(each, Math.max(total - each * i, 0));
    const paid = Math.max(Math.min(rest, amount), 0);
    rest -= paid;
    const date = stepDate(e.emi_start!, i, every);
    return { no: i + 1, date, amount, paid, status: paid >= amount ? 'paid' : date < now ? 'late' : paid > 0 ? 'part' : 'due' };
  });
  const paidCount = rows.filter((r) => r.status === 'paid').length;
  return { count, every, each, rows, paidCount, left: count - paidCount, next: rows.find((r) => r.status !== 'paid') ?? null, last: rows[count - 1].date };
}

export type Due = {
  key: string; kind: 'buyer' | 'seller' | 'expense'; who?: Person; payee?: string | null; title: string; ref: string; branch_id: number; link: string; since: string;
  total: number; paid: number; left: number; next: string | null; nextAmount: number; clears: string | null; plan: Plan | null; payments: Payment[];
  bike?: Bike; sale_id?: number; purchase_id?: number; expense_id?: number;
};
export const late = (d: Due) => Boolean(d.next && d.next < today());

/** Everything still owed in the branches on screen: by buyers, to sellers and on unpaid expenses. */
export function useDues(): Due[] {
  const { inScope } = useBranches();
  const bikes = useRows('bike_overview');
  const people = useRows('people');
  const salePays = live(useRows('sale_payments'));
  const buyPays = live(useRows('purchase_payments'));
  const genPays = live(useRows('general_expense_payments'));
  const general = useGeneralExpenses();
  return useMemo(() => {
    const person = new Map(people.map((p) => [p.id, p]));
    const out: Due[] = [];
    for (const b of bikes) {
      if (b.sale_id && inScope(b.sale_branch_id)) {
        const payments = salePays.filter((p) => p.sale_id === b.sale_id);
        const paid = payments.reduce((t, p) => t + Number(p.amount), 0);
        const total = Number(b.final_price);
        if (total - paid > 0) {
          const plan = emiPlan(b, paid);
          out.push({ key: `s${b.sale_id}`, kind: 'buyer', who: person.get(b.buyer_id!), title: bikeName(b), ref: b.invoice_no!, branch_id: b.sale_branch_id!, link: `/bikes/${b.id}?tab=payments`, since: b.sale_date!,
            total, paid, left: total - paid, next: plan ? plan.next?.date ?? null : b.sale_due_date, nextAmount: plan?.next ? plan.next.amount - plan.next.paid : total - paid,
            clears: plan ? plan.last : b.sale_due_date, plan, payments, bike: b, sale_id: b.sale_id });
        }
      }
      if (b.purchase_id && inScope(b.purchase_branch_id) && b.purchase_price > b.seller_paid) {
        const left = b.purchase_price - b.seller_paid;
        out.push({ key: `p${b.purchase_id}`, kind: 'seller', who: person.get(b.seller_id!), title: bikeName(b), ref: b.voucher_no!, branch_id: b.purchase_branch_id!, link: `/bikes/${b.id}?tab=payments`, since: b.purchase_date,
          total: b.purchase_price, paid: b.seller_paid, left, next: b.purchase_due_date, nextAmount: left, clears: b.purchase_due_date, plan: null,
          payments: buyPays.filter((p) => p.purchase_id === b.purchase_id), bike: b, purchase_id: b.purchase_id });
      }
    }
    for (const e of general) {
      const payments = genPays.filter((p) => p.expense_id === e.id);
      const paid = payments.reduce((t, p) => t + Number(p.amount), 0);
      if (e.amount - paid > 0) out.push({ key: `e${e.id}`, kind: 'expense', payee: e.payee, title: `${e.category}: ${e.description}`, ref: e.voucher_no, branch_id: e.branch_id, link: '/general-expenses', since: e.expense_date,
        total: e.amount, paid, left: e.amount - paid, next: null, nextAmount: e.amount - paid, clears: null, plan: null, payments, expense_id: e.id });
    }
    return out.sort((a, b) => (a.next ?? '9999').localeCompare(b.next ?? '9999') || b.left - a.left);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bikes, people, salePays.length, buyPays.length, genPays.length, general, inScope]);
}

/** One line about what a person owes or is owed, for search results. */
export const dueSummary = (rows: Due[]) => {
  if (!rows.length) return '';
  const left = rows.reduce((t, d) => t + d.left, 0);
  const emi = rows.find((d) => d.plan);
  const next = rows.map((d) => d.next).filter(Boolean).sort()[0];
  return [`${rows[0].kind === 'seller' ? 'To pay' : 'Owes'} NPR ${left.toLocaleString('en-IN')}`, emi?.plan && `EMI ${emi.plan.left} of ${emi.plan.count} left`, next && `next ${next < today() ? 'overdue ' : ''}${new Date(`${next}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}`].filter(Boolean).join(' · ');
};
