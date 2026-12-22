import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CalendarClock, FilePenLine, HandCoins, Hourglass, Plus, ScrollText, ShoppingCart, Trash2, Wallet } from 'lucide-react';
import { Button, Select, Tip } from '@/components/ui';
import { AddButton, BikeCell, bikeMatches, BranchChip, Empty, DueNote, ExportButton, Grid, matches, PageHead, Pager, Panel, PayChip, PeriodPicker, SearchBox, Stat, Table, useAsk, usePaged } from '@/components/shared';
import { BikeMenu, DueDateDialog, PaymentDialog, VoucherDialog } from '@/components/records';
import { bikeName, change, dueTone, useAction, useBranches, useRows, type Bike } from '@/lib/data';
import { previous, usePeriod, within } from '@/lib/period';
import { ago, date, npr, sum } from '@/lib/format';

export default function Purchases() {
  const { inScope, name } = useBranches();
  const [period, setPeriod] = usePeriod('quarter');
  const people = useRows('people');
  const drafts = useRows('purchase_drafts').filter((d) => inScope(d.branch_id));
  const all = useRows('bike_overview').filter((b) => b.purchase_id && inScope(b.purchase_branch_id));
  const [q, setQ] = useState('');
  const [params] = useSearchParams();
  const [pay, setPay] = useState(params.get('due') ? 'due' : 'all');
  const [voucher, setVoucher] = useState<Bike | null>(null);
  const [payFor, setPayFor] = useState<Bike | null>(null);
  const [moveDue, setMoveDue] = useState<Bike | null>(null);
  const ask = useAsk();
  const [act] = useAction();
  const seller = (b: Bike) => people.find((p) => p.id === b.seller_id);
  const inPeriod = all.filter((b) => within(b.purchase_date, period));
  const owingAll = pay === 'due' || pay === 'late';
  const prev = previous(period);
  const last = prev && all.filter((b) => within(b.purchase_date, prev));
  const due = (b: Bike) => b.purchase_price - b.seller_paid;
  const rows = (owingAll ? all : inPeriod).filter((b) => (bikeMatches(b, q) || matches(q, seller(b)?.name, seller(b)?.phone, b.voucher_no)) && (pay === 'all' || (pay === 'paid' ? due(b) <= 0 : due(b) > 0 && (pay === 'due' || dueTone(b.purchase_due_date) === 'late')))).sort((a, b) => b.purchase_date.localeCompare(a.purchase_date) || b.id - a.id);
  const p = usePaged(rows, 8);
  useEffect(() => p.setPage(1), [q, pay, period]); // eslint-disable-line react-hooks/exhaustive-deps
  const sheet = () => [{ title: 'Purchases', sub: `${date(period.from)} to ${date(period.to)}`, rows, columns: [{ head: 'Voucher', get: (b: Bike) => b.voucher_no }, { head: 'Date', get: (b: Bike) => b.purchase_date, kind: 'date' as const }, { head: 'Stock ID', get: (b: Bike) => b.stock_id }, { head: 'Bike', get: bikeName }, { head: 'Reg. No.', get: (b: Bike) => b.registration_no }, { head: 'Seller', get: (b: Bike) => seller(b)?.name }, { head: 'Branch', get: (b: Bike) => name(b.purchase_branch_id) }, { head: 'Price', get: (b: Bike) => b.purchase_price, kind: 'money' as const }, { head: 'Paid', get: (b: Bike) => b.seller_paid, kind: 'money' as const }, { head: 'Remaining', get: due, kind: 'money' as const }, { head: 'Next Payment', get: (b: Bike) => (due(b) > 0 ? b.purchase_due_date : null), kind: 'date' as const }], totals: ['Total', null, null, null, null, null, null, sum(rows, (b) => b.purchase_price), sum(rows, (b) => b.seller_paid), sum(rows, due), null] }];
  return (
    <>
      <PageHead crumbs={[['Purchases']]} title="Purchases" sub="Every motorcycle bought, what was paid and what is still owed to sellers." actions={<><PeriodPicker value={period} onChange={setPeriod} /><ExportButton sheets={sheet} /><AddButton to="/purchases/new">Add New Bike</AddButton></>} />
      <Grid cols="sm:grid-cols-2 lg:grid-cols-4">
        <Stat dark icon={<ShoppingCart />} value={inPeriod.length} label="Bikes Purchased" delta={last && change(inPeriod.length, last.length)} />
        <Stat icon={<Wallet />} value={npr(sum(inPeriod, (b) => b.purchase_price))} label="Total Purchase Value" />
        <Stat mint icon={<HandCoins />} tone="mint" value={npr(sum(inPeriod, (b) => b.seller_paid))} label="Paid to Sellers" />
        <Stat icon={<Hourglass />} tone="amber" value={npr(sum(all, due))} label="Owed to Sellers (All Time)" />
      </Grid>
      {drafts.length > 0 && (
        <Panel icon={<FilePenLine />} title="Saved Drafts" note={`(${drafts.length})`} className="mb-4" body="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {drafts.map((d) => (
            <div key={d.id} className="flex items-center gap-2 rounded-lg border border-line bg-white px-3 py-2">
              <Link to={`/purchases/new?draft=${d.id}`} className="min-w-0 flex-1"><b className="block truncate">{d.title}</b><span className="text-[0.88rem] text-slate">{name(d.branch_id)} · {ago(d.updated_at)}</span></Link>
              <button type="button" aria-label={`Delete draft ${d.title}`} className="p-1.5 text-danger" onClick={async () => { if (await ask({ title: 'Delete this draft?', body: 'The unfinished purchase form is removed for good.', action: 'Delete draft', danger: true })) void act('ml_delete_draft', { id: d.id }, 'Draft deleted'); }}><Trash2 className="size-5" /></button>
            </div>
          ))}
        </Panel>
      )}
      <Panel icon={<ShoppingCart />} title="Purchase Records" action={<div className="flex flex-wrap gap-3 max-sm:w-full"><SearchBox value={q} onChange={setQ} placeholder="Bike, seller or voucher no." className="w-72 max-sm:w-full" /><Select aria-label="Payment" className="w-44 bg-card max-sm:w-full" value={pay} onChange={setPay} options={[{ value: 'all', label: 'All Payments' }, { value: 'due', label: 'Balance due (all time)' }, { value: 'late', label: 'Overdue (all time)' }, { value: 'paid', label: 'Fully paid' }]} /></div>}>
        <Table min="76rem" head={<><th>#</th><th className="pl-16!">Bike Details</th><th>Voucher</th><th>Seller</th><th>Branch</th><th>Purchase Price</th><th>Paid</th><th>Remaining</th><th>Payment</th><th>Date</th><th className="text-center!">Actions</th></>}>
          {p.rows.map((b, i) => (
            <tr key={b.id}>
              <td className="font-semibold">{p.start + i + 1}</td><td><BikeCell bike={b} /></td><td className="whitespace-nowrap">{b.voucher_no}</td><td><span className="block whitespace-nowrap">{seller(b)?.name}</span><span className="text-[0.88rem] text-slate">{seller(b)?.phone}</span></td><td><BranchChip id={b.purchase_branch_id} /></td><td className="font-semibold">{npr(b.purchase_price)}</td><td>{npr(b.seller_paid)}</td><td>{npr(due(b))}<DueNote left={due(b)} on={b.purchase_due_date} /></td><td><PayChip paid={b.seller_paid} total={b.purchase_price} /></td><td className="whitespace-nowrap">{date(b.purchase_date)}</td>
              <td><span className="flex items-center justify-end gap-1.5">{due(b) > 0 && <><Button size="sm" variant="outline" onClick={() => setPayFor(b)}><Plus className="size-4" /> Pay</Button><Tip text="Change next payment date"><button type="button" aria-label="Change next payment date" onClick={() => setMoveDue(b)} className="rounded-lg bg-white p-1.5 shadow-soft"><CalendarClock className="size-5" /></button></Tip></>}<Tip text="Purchase voucher"><button type="button" aria-label="Purchase voucher" onClick={() => setVoucher(b)} className="rounded-lg bg-white p-1.5 shadow-soft"><ScrollText className="size-5" /></button></Tip><BikeMenu bike={b} /></span></td>
            </tr>
          ))}
          {!rows.length && <Empty span={11}>No purchases in this period.</Empty>}
        </Table>
        <Pager p={p} noun="purchases" />
      </Panel>
      {voucher && <VoucherDialog bike={voucher} onClose={() => setVoucher(null)} />}
      {payFor && <PaymentDialog title="Pay seller" left={due(payFor)} due={payFor.purchase_due_date} fn="ml_add_purchase_payment" target={{ purchase_id: payFor.purchase_id! }} onClose={() => setPayFor(null)} />}
      {moveDue && <DueDateDialog title="Next payment to the seller" left={due(moveDue)} due={moveDue.purchase_due_date} target={{ purchase_id: moveDue.purchase_id! }} onClose={() => setMoveDue(null)} />}
    </>
  );
}
