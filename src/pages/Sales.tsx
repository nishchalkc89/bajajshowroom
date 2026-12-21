import { useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowRight, Ban, Banknote, ChartNoAxesColumnIncreasing, CircleCheck, CircleDollarSign, Eye, FileSpreadsheet, FileText, Layers, ListChecks, MoreHorizontal, Motorbike, Pencil, Percent, Phone, Plus, Printer, ShoppingCart, SlidersHorizontal, Tag, User, Wallet } from 'lucide-react';
import { Button, Dialog, Input, Menu, MenuItem, Select } from '@/components/ui';
import { AddButton, asMoney, BikeCell, bikeMatches, BikeSelect, BranchChip, BranchSelect, Chip, DatePicker, Empty, Field, Grid, matches, MoneyInput, PageHead, Pager, Panel, PeriodPicker, Pick, SearchBox, Stat, Table, useAsk, useDefaultBranch, usePaged } from '@/components/shared';
import { Invoice, InvoiceDialog, options, PaymentDialog, useInvoice } from '@/components/records';
import { bikeName, change, live, METHODS, useAction, useBranches, useHeldBikes, useRows, useSoldBikes, type Bike } from '@/lib/data';
import { previous, usePeriod, within } from '@/lib/period';
import { date, npr, num, parseMoney, pct, sum, today } from '@/lib/format';
import { printNode, runExport } from '@/lib/export';
import { cn } from '@/lib/utils';

const blank = { price: '', discount: '', name: '', phone: '', address: '', method: 'Cash', sale_date: '', received: '', sale_costs: '' };

export default function Sales() {
  const go = useNavigate();
  const ask = useAsk();
  const [params, setParams] = useSearchParams();
  const { inScope, branches, name } = useBranches();
  const [period, setPeriod] = usePeriod();
  const held = useHeldBikes();
  const soldAll = useSoldBikes();
  const people = useRows('people');
  const sales = useRows('sales');
  const payments = live(useRows('sale_payments'));
  const forSale = held.filter((b) => b.status !== 'sold' && !b.open_transfer_id).sort((a, b) => Number(b.status === 'ready_for_sale') - Number(a.status === 'ready_for_sale') || b.id - a.id);
  const first = forSale.find((b) => String(b.id) === params.get('bike'));
  const [cycle, setCycle] = useState<number | null>(first?.id ?? null);
  const [f, setF] = useState({ ...blank, sale_date: today(), price: asMoney(first?.expected_price) });
  const [part, setPart] = useState(false);
  const [done, setDone] = useState<number | null>(null);
  const [view, setView] = useState<number | null>(null);
  const [collect, setCollect] = useState<Bike | null>(null);
  const [costs, setCosts] = useState<{ id: number; value: string } | null>(null);
  const [more, setMore] = useState(false);
  const [q, setQ] = useState('');
  const [act, busy] = useAction();
  const paper = useRef<HTMLDivElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const def = useDefaultBranch();
  const bike = forSale.find((b) => b.id === cycle);
  const saved = useInvoice(done);

  const buyer = (b: Bike) => people.find((p) => p.id === b.buyer_id);
  const got = (b: Bike) => sum(payments.filter((p) => p.sale_id === b.sale_id), (p) => p.amount);
  const due = (b: Bike) => Number(b.final_price) - got(b);
  const methodOf = (b: Bike) => sales.find((s) => s.id === b.sale_id)?.payment_method;
  const rowsAll = soldAll.filter((b) => within(b.sale_date, period));
  const prev = previous(period);
  const before = prev && soldAll.filter((b) => within(b.sale_date, prev));
  const total = sum(rowsAll, (b) => b.final_price);
  const profit = sum(rowsAll, (b) => b.gross_profit);
  const source = more ? rowsAll : soldAll;
  const list = source.filter((b) => !more || bikeMatches(b, q) || matches(q, buyer(b)?.name, buyer(b)?.phone, b.invoice_no)).sort((a, b) => b.sale_date!.localeCompare(a.sale_date!) || b.sale_id! - a.sale_id!);
  const p = usePaged(list, more ? 15 : 5);

  const price = parseMoney(f.price);
  const discount = parseMoney(f.discount);
  const reset = () => { setCycle(null); setF({ ...blank, sale_date: today() }); setDone(null); setPart(false); setParams({}, { replace: true }); form.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  const submit = async () => {
    if (!bike) return void toast.error('Select a bike.');
    const under = price - discount < bike.investment;
    if (under && !(await ask({ title: 'Sell below cost?', body: `The investment in this bike is ${npr(bike.investment)}. This sale makes a loss of ${npr(bike.investment - price + discount)}.`, action: 'Sell anyway', danger: true }))) return;
    const r = await act<{ id: number }>('ml_record_sale', { cycle_id: bike.id, price: f.price, discount: f.discount, method: f.method, sale_date: f.sale_date, sale_costs: part ? f.sale_costs : '', received: part ? f.received : '', buyer: { name: f.name, phone: f.phone, address: f.address } });
    if (r) { setDone(r.id); setCycle(null); setF({ ...blank, sale_date: today() }); setPart(false); setParams({}, { replace: true }); }
  };
  const known = () => { const m = people.find((x) => x.phone === f.phone.replace(/[^\d+]/g, '') && x.branch_id === bike?.branch_id); if (m && !f.name) setF({ ...f, name: m.name, address: m.address || '' }); };
  const report = (k: 'pdf' | 'excel') => runExport(k, [{ title: 'Sales Report', sub: `${date(period.from)} to ${date(period.to)}`, rows: rowsAll, columns: [{ head: 'Invoice', get: (b: Bike) => b.invoice_no }, { head: 'Date', get: (b: Bike) => b.sale_date, kind: 'date' }, { head: 'Bike', get: bikeName }, { head: 'Reg. No.', get: (b: Bike) => b.registration_no }, { head: 'Buyer', get: (b: Bike) => buyer(b)?.name }, { head: 'Branch', get: (b: Bike) => name(b.sale_branch_id) }, { head: 'Investment', get: (b: Bike) => b.investment, kind: 'money' }, { head: 'Final Price', get: (b: Bike) => b.final_price, kind: 'money' }, { head: 'Received', get: got, kind: 'money' }, { head: 'Gross Profit', get: (b: Bike) => b.gross_profit, kind: 'money' }, { head: 'Net Profit', get: (b: Bike) => b.net_profit, kind: 'money' }], totals: ['Total', null, null, null, null, null, sum(rowsAll, (b) => b.investment), total, sum(rowsAll, got), profit, sum(rowsAll, (b) => b.net_profit)] }]);
  const cancelSale = async (b: Bike) => { const reason = await ask({ title: `Cancel sale ${b.invoice_no}?`, body: `${bikeName(b)} goes back to stock as Ready for Sale. Payments received (${npr(got(b))}) are removed from the books, so refund the buyer first.`, reason: 'Reason', action: 'Cancel sale', danger: true }); if (reason && (await act('ml_cancel_sale', { id: b.sale_id, reason }, 'Sale cancelled')) && done === b.sale_id) setDone(null); };

  return (
    <>
      <PageHead crumbs={[['Sales & Billing']]} title="Sales & Billing" sub="Record bike sales, generate bills, and track payments and profit."
        actions={<><Menu trigger={<Button variant="white" className="h-12 px-6 text-[1.06rem]"><ChartNoAxesColumnIncreasing className="size-5" /> Sales Report</Button>}><MenuItem onSelect={() => report('pdf')}><FileText /> PDF document</MenuItem><MenuItem onSelect={() => report('excel')}><FileSpreadsheet /> Excel spreadsheet</MenuItem></Menu><AddButton onClick={reset}>Create New Sale</AddButton></>} />
      <Grid cols="sm:grid-cols-2 lg:grid-cols-[1.28fr_1fr_1.23fr_1fr]">
        <Stat icon={<Motorbike />} value={npr(total)} label={`Total Sales ${period.key === 'month' ? '(This Month)' : ''}`} delta={before && change(total, sum(before, (b) => b.final_price))} />
        <Stat icon={<Wallet />} tone="teal" value={rowsAll.length} label="Bikes Sold" delta={before && change(rowsAll.length, before.length)} />
        <Stat icon={<Layers />} tone="indigo" value={npr(profit)} label="Total Profit" delta={before && change(profit, sum(before, (b) => b.gross_profit))} />
        <Stat icon={<Percent />} tone="mint" value={pct(total ? (profit / total) * 100 : 0)} label="Profit Margin" />
      </Grid>
      <div className="grid items-start gap-3.5 lg:grid-cols-[1.87fr_1fr]">
        <div className="min-w-0 space-y-3.5">
          <Panel icon={<ShoppingCart />} title="Create New Sale" action={<button type="button" aria-expanded={part} onClick={() => setPart(!part)} className={cn('flex items-center gap-2 rounded-md px-2 py-1 text-[0.95rem] text-ocean-3 hover:underline', part && 'bg-aqua-soft')}><SlidersHorizontal className="size-4" /> Part payment &amp; costs</button>} body="px-5 pt-3 pb-4">
            <form ref={form} onSubmit={(e) => { e.preventDefault(); void submit(); }} className="grid items-end gap-x-5 gap-y-3 sm:grid-cols-12">
              <Pick label="Select Bike" required className="sm:col-span-5"><BikeSelect bikes={forSale} value={cycle} onChange={(b) => { setCycle(b.id); setDone(null); setF({ ...f, price: asMoney(b.expected_price) }); }} empty="No bike is available for sale" /></Pick>
              <Field label="Selling Price (NPR)" required className="self-start sm:col-span-4"><MoneyInput icon={<CircleDollarSign />} value={f.price} onChange={(v) => setF({ ...f, price: v })} /></Field>
              <Field label="Discount (NPR)" className="self-start sm:col-span-3"><MoneyInput icon={<Tag />} placeholder="0" value={f.discount} onChange={(v) => setF({ ...f, discount: v })} /></Field>
              <Field label="Buyer Name" required className="sm:col-span-5"><Input required icon={<User />} placeholder="Enter buyer's full name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
              <Field label="Contact Number" required className="sm:col-span-4"><Input required icon={<Phone />} inputMode="tel" placeholder="98XXXXXXXX" value={f.phone} onBlur={known} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
              <Pick label="Payment Method" required className="sm:col-span-3"><Select icon={<Banknote />} value={f.method} onChange={(method) => setF({ ...f, method })} options={options(METHODS)} /></Pick>
              {part && <>
                <Field label="Amount Received Now" className="sm:col-span-4"><MoneyInput placeholder="Blank = full payment" value={f.received} onChange={(received) => setF({ ...f, received })} /></Field>
                <Field label="Sale Costs (NPR)" className="sm:col-span-4"><MoneyInput placeholder="Commission, transfer fee…" value={f.sale_costs} onChange={(sale_costs) => setF({ ...f, sale_costs })} /></Field>
                <Field label="Buyer Address" className="sm:col-span-4"><Input value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field>
              </>}
              <Pick label="Sales Date" required className="sm:col-span-4"><DatePicker label="Sales date" value={f.sale_date} onChange={(sale_date) => setF({ ...f, sale_date })} /></Pick>
              <Pick label="Branch" required className="sm:col-span-4"><BranchSelect disabled value={String(bike?.branch_id ?? def)} onChange={() => {}} /></Pick>
              <Button type="submit" busy={busy} className="h-11 px-3 text-[1.05rem] sm:col-span-4"><ShoppingCart className="size-5" /> Generate Bill &amp; Record Sale</Button>
            </form>
          </Panel>
          <Panel icon={<ListChecks />} title={more ? 'All Sales' : 'Recent Sales'} note={more && `· ${date(period.from)} – ${date(period.to)}`} action={<Button variant="outline" className="bg-card" onClick={() => setMore(!more)}>{more ? 'Show recent' : 'View All Sales'} <ArrowRight className="size-5" /></Button>} body="px-2 pt-0 pb-2">
            {more && <div className="my-3 flex flex-wrap gap-3"><SearchBox className="min-w-56 flex-1" value={q} onChange={setQ} placeholder="Bike, buyer or invoice no." /><PeriodPicker value={period} onChange={setPeriod} /></div>}
            <Table dense min="50rem" head={<><th>#</th><th className="pl-12!">Bike (Reg. No.)</th><th>Buyer</th><th className="text-right!">Selling Price (NPR)</th><th className="text-right!">Profit (NPR)</th><th>Payment</th><th>Branch</th><th>Date</th><th>Action</th></>}>
              {p.rows.map((b, i) => (
                <tr key={b.sale_id}>
                  <td className="font-semibold">{p.start + i + 1}</td><td><BikeCell bike={b} paren /></td><td>{buyer(b)?.name}</td><td className="text-right font-bold">{num(b.final_price)}</td><td className={cn('text-right font-bold', Number(b.gross_profit) < 0 ? 'text-danger' : 'text-[#0b8a3c]')}>{num(b.gross_profit)}</td>
                  <td>{due(b) > 0 ? <Chip tone="amber" className="rounded-md">Due {num(due(b))}</Chip> : <Chip tone="grey" className="rounded-md bg-[#e6eef7]">{methodOf(b)}</Chip>}</td><td><BranchChip id={b.sale_branch_id} /></td><td className="whitespace-nowrap">{date(b.sale_date)}</td>
                  <td><span className="flex items-center gap-2"><button type="button" aria-label={`View invoice ${b.invoice_no}`} className="p-1" onClick={() => setView(b.sale_id)}><Eye className="size-5" /></button>
                    <Menu trigger={<button type="button" aria-label={`More for ${b.invoice_no}`} className="p-1"><MoreHorizontal className="size-5" /></button>}>
                      {due(b) > 0 && <MenuItem onSelect={() => setCollect(b)}><Plus /> Receive payment</MenuItem>}
                      <MenuItem onSelect={() => setView(b.sale_id)}><Printer /> Print invoice</MenuItem><MenuItem onSelect={() => go(`/bikes/${b.id}?tab=payments`)}><Wallet /> Payments &amp; bike</MenuItem>
                      <MenuItem onSelect={() => setCosts({ id: b.sale_id!, value: asMoney(b.sale_costs) })}><Pencil /> Edit sale costs</MenuItem><MenuItem danger onSelect={() => cancelSale(b)}><Ban /> Cancel sale</MenuItem>
                    </Menu></span></td>
                </tr>
              ))}
              {!list.length && <Empty span={9}>No sales {more ? 'in this period' : 'yet'}.</Empty>}
            </Table>
            {more && <Pager p={p} noun="sales" />}
          </Panel>
          {more && sales.some((s) => s.cancelled_at && inScope(s.branch_id)) && <Panel icon={<Ban />} title="Cancelled Sales">{sales.filter((s) => s.cancelled_at && inScope(s.branch_id)).map((s) => <p key={s.id} className="flex justify-between border-b border-line py-2 last:border-0"><span>{s.invoice_no} · {s.cancel_reason}</span><span>{npr(s.final_price)} · {date(s.cancelled_at)}</span></p>)}</Panel>}
        </div>
        <Panel icon={<FileText />} title="Sales Invoice" note="(Preview)" action={<Button size="sm" variant="outline" className="h-9 bg-card" onClick={() => (saved ? printNode(paper.current) : toast.info('Record the sale first. The invoice gets its number then.'))}><Printer className="size-5" /> Print / PDF</Button>}>
          <Invoice ref={paper} d={saved ?? { no: 'INV-XXXX-XXXX', branch: branches.find((b) => b.id === (bike?.branch_id ?? Number(def))), buyer: f.name, contact: f.phone, address: part ? f.address : '', date: f.sale_date, bike, price, discount, received: part && f.received ? parseMoney(f.received) : Math.max(price - discount, 0) }} />
          {saved && <p role="status" className="mt-3 flex items-center justify-center gap-3 rounded-lg border border-[#2bb98a] bg-[#e4faf0] py-3.5 text-[1.06rem] font-bold text-[#0b5238]"><CircleCheck className="size-7" /> Sale Recorded Successfully!</p>}
        </Panel>
      </div>
      {view && <InvoiceDialog saleId={view} onClose={() => setView(null)} />}
      {collect && <PaymentDialog title={`Receive payment · ${collect.invoice_no}`} left={due(collect)} fn="ml_add_sale_payment" target={{ sale_id: collect.sale_id! }} onClose={() => setCollect(null)} />}
      <Dialog open={Boolean(costs)} onClose={() => setCosts(null)} title="Sale costs" sub="Commission, ownership transfer, delivery. They lower the net profit, not the invoice.">
        {costs && <form onSubmit={async (e) => { e.preventDefault(); if (await act('ml_update_sale', { id: costs.id, sale_costs: costs.value }, 'Sale costs saved')) setCosts(null); }}><Field label="Sale Costs (NPR)"><MoneyInput value={costs.value} onChange={(value) => setCosts({ ...costs, value })} /></Field><div className="mt-5 flex justify-end gap-3"><Button variant="line" onClick={() => setCosts(null)}>Cancel</Button><Button type="submit" busy={busy}>Save</Button></div></form>}
      </Dialog>
    </>
  );
}
