import { Fragment, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlarmClock, CalendarClock, CalendarDays, ChevronDown, ChevronUp, HandCoins, MoreHorizontal, Phone, Plus, ReceiptText, Wallet } from 'lucide-react';
import { Button, Menu, MenuItem, Select } from '@/components/ui';
import { BranchChip, Empty, ExportButton, Grid, matches, PageHead, Pager, Panel, SearchBox, Segmented, Stat, Table, usePaged } from '@/components/shared';
import { DueDateDialog, PaymentDialog, PlanDialog, Schedule } from '@/components/records';
import { useDues, type Due } from '@/lib/dues';
import { date, npr, num, sum, today } from '@/lib/format';
import { cn } from '@/lib/utils';

type Kind = Due['kind'];
const NOUN: Record<Kind, string> = { buyer: 'From Buyers', seller: 'To Sellers', expense: 'Unpaid Expenses' };
const inDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const when = (d: Due) => (!d.next ? 'none' : d.next < today() ? 'late' : d.next <= inDays(today(), 7) ? 'week' : 'later');

/** Everything still owed, who owes it, how much and when it will be cleared. */
export default function Dues() {
  const [params, setParams] = useSearchParams();
  const go = useNavigate();
  const all = useDues();
  const [kind, setKind] = useState<Kind>((params.get('tab') as Kind) || 'buyer');
  const [q, setQ] = useState(params.get('q') || '');
  const [state, setState] = useState(params.get('show') || 'all');
  const [open, setOpen] = useState<string | null>(null);
  const [pay, setPay] = useState<Due | null>(null);
  const [plan, setPlan] = useState<Due | null>(null);
  useEffect(() => { if (params.toString()) setParams({}, { replace: true }); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const of = (k: Kind) => all.filter((d) => d.kind === k);
  const buyers = of('buyer'), sellers = of('seller'), expenses = of('expense');
  const lateBuyers = buyers.filter((d) => when(d) === 'late');
  const weekAll = all.filter((d) => d.kind !== 'expense' && when(d) === 'week');
  const rows = useMemo(() => of(kind).filter((d) => (state === 'all' || when(d) === state) && matches(q, d.who?.name, d.who?.phone, d.payee, d.title, d.ref, d.bike?.registration_no)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [all, kind, state, q]);
  const p = usePaged(rows, 12);
  useEffect(() => p.setPage(1), [kind, state, q]); // eslint-disable-line react-hooks/exhaustive-deps

  const name = (d: Due) => d.who?.name || d.payee || '—';
  const sheet = () => [{
    title: `Dues - ${NOUN[kind]}`, sub: `As of ${date(today())}`, rows,
    columns: [
      { head: kind === 'seller' ? 'Seller' : kind === 'buyer' ? 'Buyer' : 'Payee', get: name }, { head: 'Phone', get: (d: Due) => d.who?.phone }, { head: 'For', get: (d: Due) => d.title }, { head: 'Ref.', get: (d: Due) => d.ref },
      { head: 'Total', get: (d: Due) => d.total, kind: 'money' as const }, { head: 'Paid', get: (d: Due) => d.paid, kind: 'money' as const }, { head: 'Remaining', get: (d: Due) => d.left, kind: 'money' as const },
      { head: 'Plan', get: (d: Due) => (d.plan ? `EMI ${d.plan.paidCount}/${d.plan.count} paid, ${d.plan.left} left` : 'One payment') },
      { head: 'Next Payment', get: (d: Due) => d.next, kind: 'date' as const }, { head: 'Next Amount', get: (d: Due) => d.nextAmount, kind: 'money' as const }, { head: 'Cleared On', get: (d: Due) => d.clears, kind: 'date' as const },
    ],
    totals: ['Total', null, null, null, sum(rows, (d) => d.total), sum(rows, (d) => d.paid), sum(rows, (d) => d.left), null, null, null, null],
  }];

  return (
    <>
      <PageHead crumbs={[['Dues & EMI']]} title="Dues & EMI" sub="Everything still owed: by buyers, to sellers and on unpaid expenses, with the next payment and when it will be cleared."
        actions={<ExportButton sheets={sheet} name={`Dues ${NOUN[kind]}`} />} />
      <Grid cols="sm:grid-cols-2 lg:grid-cols-4">
        <Stat dark icon={<HandCoins />} value={npr(sum(buyers, (d) => d.left))} label={`To collect from buyers (${buyers.length})`} />
        <Stat icon={<AlarmClock />} tone="amber" value={<span className={cn(lateBuyers.length > 0 && 'text-danger')}>{npr(sum(lateBuyers, (d) => d.left))}</span>} label={`Overdue from buyers (${lateBuyers.length})`} />
        <Stat icon={<CalendarDays />} tone="teal" value={npr(sum(weekAll, (d) => d.nextAmount))} label={`Due in the next 7 days (${weekAll.length})`} />
        <Stat icon={<Wallet />} tone="indigo" value={npr(sum(sellers, (d) => d.left) + sum(expenses, (d) => d.left))} label={`To pay: sellers & expenses (${sellers.length + expenses.length})`} />
      </Grid>
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
        <Segmented className="p-0.5" value={kind} onChange={(k) => { setKind(k as Kind); setOpen(null); }} tabs={(['buyer', 'seller', 'expense'] as Kind[]).map((k) => ({ key: k, label: `${NOUN[k]} (${of(k).length})` }))} />
        <div className="flex flex-wrap gap-3 max-sm:w-full">
          <SearchBox className="h-11 w-80 max-sm:w-full" value={q} onChange={setQ} placeholder="Name, phone, bike, invoice or voucher no." />
          <Select aria-label="Show" className="h-11 w-48 bg-card max-sm:w-full" value={state} onChange={setState} options={[{ value: 'all', label: 'All dues' }, { value: 'late', label: 'Overdue' }, { value: 'week', label: 'Due in 7 days' }, { value: 'later', label: 'Later' }, { value: 'none', label: 'No date set' }]} />
        </div>
      </div>
      <Panel icon={<ReceiptText />} title={NOUN[kind]} note={`· ${npr(sum(rows, (d) => d.left))} remaining`} body="px-2 pt-0 pb-2">
        <Table min="70rem" head={<><th>#</th><th>{kind === 'buyer' ? 'Buyer' : kind === 'seller' ? 'Seller' : 'Payee'}</th><th>{kind === 'expense' ? 'Expense' : 'Bike'}</th><th>Branch</th><th className="text-right!">Total</th><th className="text-right!">Paid</th><th className="text-right!">Remaining</th><th>Plan</th><th>Next Payment</th><th>Cleared On</th><th className="text-center!">Actions</th></>}>
          {p.rows.map((d, i) => {
            const w = when(d);
            const shown = open === d.key;
            return (
              <Fragment key={d.key}>
                <tr className={cn('cursor-pointer', shown && 'bg-[#e6f1fc]')} onClick={() => setOpen(shown ? null : d.key)}>
                  <td className="font-semibold">{p.start + i + 1}</td>
                  <td><b className="block whitespace-nowrap">{name(d)}</b>{d.who?.phone && <a href={`tel:${d.who.phone}`} onClick={(e) => e.stopPropagation()} className="flex items-center gap-1.5 text-[0.88rem] text-ocean-3 hover:underline"><Phone className="size-3.5" />{d.who.phone}</a>}</td>
                  <td><span className="block whitespace-nowrap">{d.title}</span><span className="text-[0.86rem] text-slate">{d.ref}{d.bike && ` · ${d.bike.registration_no}`}</span></td>
                  <td><BranchChip id={d.branch_id} /></td>
                  <td className="text-right">{num(d.total)}</td><td className="text-right">{num(d.paid)}</td><td className="text-right font-bold">{num(d.left)}</td>
                  <td className="whitespace-nowrap">{d.plan ? <><span className="rounded bg-[#e2f0fc] px-1.5 text-[0.82rem] font-bold text-ocean-2">EMI</span> <b>{d.plan.left}</b> of {d.plan.count} left<span className="block text-[0.84rem] text-slate">{npr(d.plan.each)} / {d.plan.every}</span></> : d.kind === 'expense' ? <span className="text-slate">—</span> : 'One payment'}</td>
                  <td className="whitespace-nowrap">{d.next ? <><b className={cn(w === 'late' ? 'text-danger' : w === 'week' ? 'text-[#b26a00]' : '')}>{w === 'late' ? 'Overdue · ' : ''}{date(d.next)}</b><span className="block text-[0.86rem]">{npr(d.nextAmount)}</span></> : <span className="text-slate">{d.kind === 'expense' ? 'Not scheduled' : 'Date not set'}</span>}</td>
                  <td className="whitespace-nowrap">{d.clears ? date(d.clears) : '—'}</td>
                  <td onClick={(e) => e.stopPropagation()}><span className="flex items-center justify-end gap-1.5">
                    <Button size="sm" variant="outline" onClick={() => setPay(d)}><Plus className="size-4" /> {d.kind === 'buyer' ? 'Receive' : 'Pay'}</Button>
                    <button type="button" aria-label={shown ? 'Hide details' : 'Show details'} className="p-1" onClick={() => setOpen(shown ? null : d.key)}>{shown ? <ChevronUp className="size-5" /> : <ChevronDown className="size-5" />}</button>
                    {d.kind !== 'expense' && <Menu trigger={<button type="button" aria-label={`More for ${d.ref}`} className="p-1"><MoreHorizontal className="size-5" /></button>}>
                      <MenuItem onSelect={() => setPlan(d)}><CalendarClock /> {d.kind === 'buyer' ? 'Payment plan / EMI' : 'Change next payment date'}</MenuItem>
                      {d.bike && <MenuItem onSelect={() => go(d.link)}><ReceiptText /> Open bike & payments</MenuItem>}
                    </Menu>}
                  </span></td>
                </tr>
                {shown && (
                  <tr className="bg-[#f4f9fe]"><td colSpan={11} className="p-3!">
                    <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
                      <div>{d.plan ? <Schedule plan={d.plan} /> : <p className="text-[0.95rem]">{d.next ? <>The remaining <b>{npr(d.left)}</b> is to be {d.kind === 'buyer' ? 'received' : 'paid'} on <b>{date(d.next)}</b>.</> : <>No date set for the remaining <b>{npr(d.left)}</b>.</>}{d.kind === 'buyer' && <> Use <b>Payment plan / EMI</b> in the ⋯ menu to split it into installments.</>}</p>}</div>
                      <div>
                        <p className="mb-1.5 text-[0.93rem] font-bold">Payments so far · since {date(d.since)}</p>
                        {d.payments.length ? <table className="w-full text-[0.9rem]"><tbody>{[...d.payments].sort((a, b) => a.paid_on.localeCompare(b.paid_on)).map((x) => <tr key={x.id} className="border-b border-line [&>td]:py-1"><td className="whitespace-nowrap">{date(x.paid_on)}</td><td>{x.method}</td><td className="text-right font-semibold">{num(x.amount)}</td></tr>)}</tbody></table> : <p className="text-slate">No payment yet.</p>}
                        {d.bike && <Link to={d.link} className="mt-2 inline-block text-[0.9rem] font-semibold text-ocean-3 hover:underline">Open the bike & all its payments →</Link>}
                      </div>
                    </div>
                  </td></tr>
                )}
              </Fragment>
            );
          })}
          {!rows.length && <Empty span={11}>{of(kind).length ? 'Nothing matches.' : `Nothing is owed ${kind === 'buyer' ? 'by buyers' : kind === 'seller' ? 'to sellers' : 'on expenses'}.`}</Empty>}
        </Table>
        <Pager p={p} noun="dues" />
      </Panel>
      {pay && (pay.kind === 'buyer'
        ? <PaymentDialog title={`Receive payment · ${pay.ref}`} left={pay.left} due={pay.next} emi={Boolean(pay.plan)} amount={pay.plan ? pay.nextAmount : undefined} fn="ml_add_sale_payment" target={{ sale_id: pay.sale_id! }} onClose={() => setPay(null)} />
        : pay.kind === 'seller'
          ? <PaymentDialog title={`Pay seller · ${pay.ref}`} left={pay.left} due={pay.next} fn="ml_add_purchase_payment" target={{ purchase_id: pay.purchase_id! }} onClose={() => setPay(null)} />
          : <PaymentDialog title={`Pay ${pay.ref}`} left={pay.left} fn="ml_add_general_payment" target={{ expense_id: pay.expense_id! }} onClose={() => setPay(null)} />)}
      {plan && (plan.kind === 'buyer'
        ? <PlanDialog bike={plan.bike!} left={plan.left} onClose={() => setPlan(null)} />
        : <DueDateDialog title="Next payment to the seller" left={plan.left} due={plan.next} target={{ purchase_id: plan.purchase_id! }} onClose={() => setPlan(null)} />)}
    </>
  );
}
