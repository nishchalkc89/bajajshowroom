import { useEffect, useState, type ReactNode } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Archive, CalendarClock, Check, ChartNoAxesColumnIncreasing, ChevronLeft, ChevronRight, Coins, CreditCard, Expand, FileText, History, Layers, LayoutGrid, LoaderCircle, MapPin, MoreHorizontal, Motorbike, Package, Pencil, Percent, Phone, Plus, Printer, Tag, Trash2, TrendingUp, Wrench, Calendar } from 'lucide-react';
import { Button, Dialog, Select } from '@/components/ui';
import { Badge, Card, Chip, DueNote, Empty, PageHead, Panel, PayChip, Segmented, StatusChip, Table, useAsk, type Tone } from '@/components/shared';
import { BikeMenu, CONDITIONS, DOC_KINDS, DueDateDialog, EditBikeDialog, PlanDialog, Schedule, ExpenseDialog, InvoiceDialog, PaymentDialog, useVoid, VoucherDialog } from '@/components/records';
import { bikeName, live, STATUS, useAction, useApp, useAudit, useBranches, useRows, type Bike, type BikeExpense, type Payment } from '@/lib/data';
import { IMAGES, IMAGES_PDF, openFile, pickFiles, uploadFile, useFileUrl } from '@/lib/files';
import { date, dateTime, money, npr, num, pct, shortDay, sum } from '@/lib/format';
import { cn } from '@/lib/utils';
import { emiPlan } from '@/lib/dues';

const Rows = ({ rows, wide }: { rows: [string, ReactNode][]; wide?: boolean }) => <dl>{rows.map(([k, v]) => <div key={k} className={cn('flex items-center border-b border-line py-[0.43rem] last:border-0', wide ? 'text-[1.04rem]' : 'text-[0.97rem]')}><dt className={cn('w-[46%] shrink-0', wide ? 'font-semibold' : 'font-medium')}>{k}</dt><dd className="min-w-0 break-words">{v || '—'}</dd></div>)}</dl>;

const Photo = ({ path, className, fit = 'object-cover' }: { path: string; className?: string; fit?: string }) => {
  const url = useFileUrl(path);
  return url ? <img src={url} alt="" className={cn('size-full', fit, className)} /> : <span className="grid size-full place-items-center"><LoaderCircle className="size-6 animate-spin text-slate" /></span>;
};

function Gallery({ photos, add, busy }: { photos: string[]; add?: () => void; busy: boolean }) {
  const [at, setAt] = useState(0);
  const [full, setFull] = useState(false);
  const i = Math.min(at, Math.max(photos.length - 1, 0));
  const step = (n: number) => setAt((i + n + photos.length) % photos.length);
  const big = photos[i];
  const arrow = 'absolute top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-white shadow-md';
  return (
    <div className="min-w-0">
      <div className="relative h-[15rem] overflow-hidden rounded-xl bg-linear-to-b from-[#eceef0] to-[#dfe2e5]">
        {big ? <Photo path={big} fit="object-contain" /> : <img src="/assets/bike.webp" alt="" className="size-full object-contain p-4 opacity-80" />}
        {photos.length > 1 && <><button type="button" aria-label="Previous photo" onClick={() => step(-1)} className={cn(arrow, 'left-3')}><ChevronLeft /></button><button type="button" aria-label="Next photo" onClick={() => step(1)} className={cn(arrow, 'right-3')}><ChevronRight /></button></>}
        {big && <button type="button" aria-label="Full size" onClick={() => setFull(true)} className="absolute top-3 right-7 grid size-7 place-items-center rounded-full bg-ocean-3/90 text-white"><Expand className="size-4" /></button>}
        {!big && add && <Button variant="white" busy={busy} onClick={add} className="absolute bottom-3 left-1/2 -translate-x-1/2"><Plus className="size-5" /> Add photos</Button>}
      </div>
      {photos.length > 0 && (
        <div className="mt-2.5 grid grid-cols-5 gap-2.5">
          {photos.slice(0, 10).map((p, n) => <button key={p} type="button" aria-label={`Photo ${n + 1}`} onClick={() => setAt(n)} className={cn('h-[3.6rem] overflow-hidden rounded-lg border-2 bg-[#e6e8ea]', n === i ? 'border-[#12905f]' : 'border-transparent')}><Photo path={p} /></button>)}
          {add && photos.length < 10 && photos.length !== 5 && <button type="button" aria-label="Add photos" onClick={add} className="grid h-[3.6rem] place-items-center rounded-lg border border-dashed border-ocean-3/60 hover:bg-aqua-pale">{busy ? <LoaderCircle className="size-5 animate-spin" /> : <Plus className="size-5" />}</button>}
        </div>
      )}
      <Dialog open={full} onClose={() => setFull(false)} title="Photo" wide>{big && <div className="h-[70vh]"><Photo path={big} fit="object-contain" /></div>}</Dialog>
    </div>
  );
}

const Steps = ({ bike }: { bike: Bike }) => {
  const at = { in_stock: 0, under_repair: 1, ready_for_sale: 2, sold: 3 }[bike.status];
  const items = [['Purchased', shortDay(bike.purchase_date)], [at === 1 ? 'Reconditioning' : 'Reconditioned', at >= 2 ? shortDay(bike.ready_at) : ''], ['Ready for Sale', ''], ['Sold', shortDay(bike.sale_date)]];
  return (
    <ol className="grid grid-cols-4">
      {items.map(([l, d], i) => (
        <li key={l} className="relative flex flex-col items-center text-center">
          {i > 0 && <i className={cn('absolute top-[0.9rem] right-1/2 h-0.5 w-full', i <= at ? 'bg-[#12a676]' : 'bg-[#c3d5e8]')} />}
          <span className={cn('relative z-1 grid size-[1.9rem] place-items-center rounded-full', i < at || at === 3 || (i === 0 && at === 0) ? 'btn-green text-white' : i === at ? 'border-2 border-[#12a676] bg-card' : 'border-2 border-[#b7cbe0] bg-card')}>{i < at || at === 3 || (i === 0 && at === 0) ? <Check className="size-5" strokeWidth={3} /> : i === at && <i className="size-4 rounded-full bg-[#01a474]" />}</span>
          <b className={cn('mt-1.5 text-[0.82rem] leading-tight font-semibold', i === at && at > 0 && at < 3 && 'text-aqua-ink')}>{l}</b><span className="text-[0.88rem] text-navy">{d}</span>
        </li>
      ))}
    </ol>
  );
};
const Foot = ({ icon, tone, value, label }: { icon: ReactNode; tone: Tone; value: string; label: string }) => <div className="flex items-center gap-5 px-4 py-3 lg:border-l lg:border-line lg:first:border-0"><Badge tone={tone}>{icon}</Badge><span><b className="block text-[1.48rem] leading-tight tracking-[-0.02em]">{value}</b><span className="text-[1.08rem] text-navy">{label}</span></span></div>;

const Payments = ({ rows, kind, names }: { rows: Payment[]; kind: 'purchase_payments' | 'sale_payments'; names: Record<string, string> }) => {
  const remove = useVoid();
  return (
    <Table dense min="36rem" head={<><th>#</th><th>Date</th><th>Amount (NPR)</th><th>Method</th><th>Note</th><th>Recorded By</th><th /></>}>
      {rows.map((p, i) => <tr key={p.id} className={cn(p.voided_at && 'text-slate line-through')}><td>{i + 1}</td><td className="whitespace-nowrap">{date(p.paid_on)}</td><td className="font-semibold">{num(p.amount)}</td><td>{p.method}</td><td>{p.voided_at ? `Removed: ${p.void_reason}` : p.note || '—'}</td><td>{names[p.created_by]}</td><td className="text-right">{!p.voided_at && <button type="button" aria-label="Remove payment" className="p-1 text-danger" onClick={() => remove(kind, p.id, 'payment')}><Trash2 className="size-[1.15rem]" /></button>}</td></tr>)}
      {!rows.length && <Empty span={7}>No payments recorded yet.</Empty>}
    </Table>
  );
};

export default function BikeDetails() {
  const id = Number(useParams().id);
  const bikes = useRows('bike_overview');
  const bike = bikes.find((b) => b.id === id);
  if (!bike) return <Card className="p-12 text-center"><h1 className="text-xl font-bold">Motorcycle not found</h1><p className="my-3 text-slate">It does not exist, or it belongs to another branch.</p><Link to="/bikes" className="font-semibold text-aqua-ink underline">Back to inventory</Link></Card>;
  return <Details key={id} bike={bike} others={bikes.filter((b) => b.bike_id === bike.bike_id && b.id !== id)} />;
}

function Details({ bike, others }: { bike: Bike; others: Bike[] }) {
  const { names, isOwner, profile } = useApp();
  const { name } = useBranches();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState(params.get('tab') || 'overview');
  const [dialog, setDialog] = useState<'edit' | 'expense' | 'pay' | 'collect' | 'invoice' | 'voucher' | 'due-out' | 'due-in' | null>(params.get('voucher') ? 'voucher' : null);
  const [editing, setEditing] = useState<BikeExpense | null>(null);
  const [kind, setKind] = useState('bluebook');
  const [up, setUp] = useState(false);
  const [act] = useAction();
  const ask = useAsk();
  const remove = useVoid();
  useEffect(() => { if (params.get('voucher')) setParams({}, { replace: true }); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const seller = useRows('people').find((p) => p.id === bike.seller_id);
  const buyer = useRows('people').find((p) => p.id === bike.buyer_id);
  const cats = useRows('expense_categories');
  const expenses = live(useRows('bike_expenses')).filter((e) => e.cycle_id === bike.id).sort((a, b) => a.expense_date.localeCompare(b.expense_date) || a.id - b.id);
  const docs = useRows('bike_documents').filter((d) => d.cycle_id === bike.id && !d.archived_at);
  const photos = docs.filter((d) => d.kind === 'photo');
  const papers = docs.filter((d) => d.kind !== 'photo');
  const paidOut = useRows('purchase_payments').filter((p) => p.purchase_id === bike.purchase_id);
  const paidIn = useRows('sale_payments').filter((p) => p.sale_id === bike.sale_id && bike.sale_id);
  const plan = bike.sale_id ? emiPlan(bike, sum(paidIn.filter((p) => !p.voided_at), (p) => p.amount)) : null;
  const prices = useRows('price_history').filter((h) => h.cycle_id === bike.id).sort((a, b) => b.changed_at.localeCompare(a.changed_at));
  const audit = useAudit(bike.id);

  const mine = isOwner || bike.branch_id === profile.branch_id;
  const boughtHere = isOwner || bike.purchase_branch_id === profile.branch_id;
  const sold = bike.status === 'sold';
  const canCost = mine && !bike.archived_at && (!sold || isOwner);
  const owed = bike.purchase_price - bike.seller_paid;
  const collected = sum(live(paidIn), (p) => p.amount);
  const sell = bike.final_price ?? bike.expected_price;
  const profit = sell ? sell - bike.investment : null;
  const margin = profit === null || !bike.investment ? null : (profit / bike.investment) * 100;
  const upload = async (k: string) => {
    const files = await pickFiles(k === 'photo' ? IMAGES : IMAGES_PDF, true);
    if (!files.length) return;
    setUp(true);
    const done = (await Promise.all(files.map((f) => uploadFile(f, `${bike.branch_id}/bikes`)))).filter((x) => x !== null);
    if (done.length) await act('ml_add_documents', { cycle_id: bike.id, documents: done.map((d) => ({ ...d, kind: k })) }, `${done.length} file${done.length > 1 ? 's' : ''} added`);
    setUp(false);
  };
  const archive = async (d: { id: number; name: string }) => { if (await ask({ title: 'Archive this file?', body: `${d.name} is hidden from this bike. The stored file is kept.`, action: 'Archive', danger: true })) void act('ml_archive_document', { id: d.id }, 'File archived'); };

  const expenseTable = (full?: boolean) => (
    <>
      <Table min={full ? '52rem' : '24rem'} head={<><th>#</th><th>Date</th>{full && <th>Category</th>}<th>Description</th>{full && <><th>Supplier</th><th>Branch</th></>}<th>Amount (NPR)</th><th /></>}>
        {expenses.map((e, i) => (
          <tr key={e.id} className="[&>td]:py-2.5!"><td className="font-bold">{i + 1}</td><td className="whitespace-nowrap">{date(e.expense_date)}</td>{full && <td>{cats.find((c) => c.id === e.category_id)?.name}</td>}<td>{e.description}</td>{full && <><td>{e.supplier || '—'}</td><td>{name(e.branch_id)}</td></>}<td>{num(e.amount)}</td>
            <td className="text-right whitespace-nowrap">{full && e.receipt_path && <button type="button" aria-label="Open receipt" className="p-1" onClick={() => openFile(e.receipt_path!)}><FileText className="size-5" /></button>}{canCost && (isOwner || e.branch_id === profile.branch_id) && <><button type="button" aria-label="Edit expense" className="p-1" onClick={() => setEditing(e)}><Pencil className="size-5" /></button><button type="button" aria-label="Remove expense" className="ml-2 p-1 text-danger" onClick={() => remove('bike_expenses', e.id, 'expense')}><Trash2 className="size-5" /></button></>}</td></tr>
        ))}
        {!expenses.length && <Empty span={full ? 8 : 5}>No repair expenses yet.</Empty>}
      </Table>
      <p className="mt-3 rounded-lg bg-aqua-pale py-2.5 text-center text-[1.08rem] font-bold">Total Reconditioning Cost: <span className="text-[1.18rem] text-aqua-ink">{npr(bike.expense_total)}</span></p>
    </>
  );

  return (
    <>
      <PageHead crumbs={[['Bikes / Inventory', '/bikes'], ['Bike Details']]} title={bikeName(bike)} note={<span className="ml-2 inline-flex gap-2 align-middle text-base tracking-normal"><StatusChip status={bike.status} className="px-4 py-1.5 text-[1.04rem]" />{bike.archived_at && <Chip tone="red">Archived</Chip>}</span>} sub={[`Reg. No: ${bike.registration_no}`, bike.chassis_no && `Chassis: ${bike.chassis_no}`, bike.engine_no && `Engine: ${bike.engine_no}`, bike.stock_id].filter(Boolean).join('   |   ')}
        actions={<>
          {mine && <Button variant="white" className="h-[2.9rem] px-5 text-[1.04rem]" onClick={() => setDialog('edit')}><Pencil className="size-5" /> Edit</Button>}
          {canCost && <Button variant="white" className="h-[2.9rem] px-5 text-[1.04rem]" onClick={() => setDialog('expense')}><Wrench className="size-5" /> Add Expense</Button>}
          {sold ? bike.sale_id && <Button className="h-[2.9rem] px-5 text-[1.04rem]" onClick={() => setDialog('invoice')}><Printer className="size-5" /> Invoice</Button> : mine && !bike.archived_at && <Link to={bike.open_transfer_id ? `/transfers?id=${bike.open_transfer_id}` : `/sales?bike=${bike.id}`} className="btn-green inline-flex h-[2.9rem] items-center gap-2 rounded-lg px-5 text-[1.04rem] font-semibold text-white shadow-soft"><Tag className="size-5" /> {bike.open_transfer_id ? 'View Transfer' : 'Record Sale'}</Link>}
          <BikeMenu bike={bike} trigger={<Button variant="white" aria-label="More actions" className="h-[2.9rem]"><MoreHorizontal className="size-5" /></Button>} />
        </>} />

      <div className="mb-4 grid gap-4 lg:grid-cols-[1.01fr_0.83fr_1fr]">
        <Gallery photos={photos.map((p) => p.path)} busy={up} add={mine && !bike.archived_at ? () => void upload('photo') : undefined} />
        <Panel plain icon={<Motorbike />} title="Bike Information" body="px-7 pt-0"><Rows wide rows={[['Brand', bike.brand], ['Model', bike.model], ['Year', bike.year], ['Color', bike.color], ['CC', bike.cc], ['Odometer', bike.odometer !== null && `${num(bike.odometer)} km`], ['Condition', <Chip key="c" tone={bike.condition === 'good' ? 'mint' : 'amber'} className="text-[0.97rem]">{CONDITIONS.find((c) => c[0] === bike.condition)![1]}</Chip>], ['Branch', <span key="b" className="flex items-center gap-3"><MapPin className="size-5" />{name(bike.branch_id)} Branch</span>]]} /></Panel>
        <Panel plain icon={<Coins />} title="Financial Summary" body="px-4 pt-1">
          {([['Purchase Price', npr(bike.purchase_price)], ['Total Reconditioning Cost', npr(bike.expense_total)]] as const).map(([k, v]) => <p key={k} className="flex justify-between border-b border-line px-3 py-2 text-[1.06rem] last:border-0"><span>{k}</span><span>{v}</span></p>)}
          <p className="flex items-center justify-between rounded-lg bg-aqua-pale px-3.5 py-2.5 font-bold"><span className="text-[1.08rem]">Total Investment</span><span className="text-[1.16rem]">{npr(bike.investment)}</span></p>
          <p className="flex justify-between px-3 py-2.5 text-[1.06rem]"><span>{sold ? 'Final Selling Price' : 'Expected Selling Price'}</span><span>{money(sell)}</span></p>
          <p className={cn('flex items-center justify-between gap-2 rounded-lg px-3.5 py-4 font-bold', profit !== null && profit < 0 ? 'bg-[#ffe3e3]' : 'bg-aqua-pale')}><span className="text-[1.08rem]">{sold ? 'Gross Profit' : 'Expected Profit'}</span><span className={cn('flex items-center gap-2 text-[1.3rem]', profit !== null && profit < 0 ? 'text-danger' : 'text-aqua-ink')}><ChartNoAxesColumnIncreasing className="size-5" />{money(profit)} {margin !== null && <small className="text-[0.82rem] text-ink">({pct(margin)})</small>}</span></p>
          {sold && Number(bike.sale_costs) > 0 && <p className="flex justify-between px-3 pt-2 text-[0.96rem]"><span>Net after {npr(bike.sale_costs)} sale costs</span><b>{npr(bike.net_profit)}</b></p>}
        </Panel>
      </div>

      <Segmented className="mb-4 p-1.5" value={tab} onChange={setTab} tabs={[{ key: 'overview', label: <><LayoutGrid /> Overview</> }, { key: 'expenses', label: <><Wrench /> Expenses ({expenses.length})</> }, { key: 'payments', label: <><CreditCard /> Payments</> }, { key: 'documents', label: <><FileText /> Documents ({papers.length})</> }, { key: 'activity', label: <><History /> Activity Log</> }]} />

      {tab === 'overview' && (
        <div className="mb-4 grid gap-4 lg:grid-cols-[1fr_1.57fr_1.24fr]">
          <Panel plain icon={<Package />} title="Purchase Details" body="px-5 pt-0"><Rows rows={[['Seller Name', seller?.name || `${name(bike.purchase_branch_id)} record`], ['Contact', seller && <span key="p" className="flex items-center gap-2"><Phone className="size-5" />{seller.phone}</span>], ['Purchase Date', <span key="d" className="flex items-center gap-2"><Calendar className="size-5" />{date(bike.purchase_date)}</span>], ...(boughtHere ? ([['Payment Status', <PayChip key="s" paid={bike.seller_paid} total={bike.purchase_price} />], ['Paid (Advance)', npr(bike.seller_paid)], ['Remaining to Seller', npr(owed)]] as [string, ReactNode][]) : [])]} /></Panel>
          <Panel plain icon={<Wrench />} title={<span className="text-[1.18rem]">Reconditioning / Repair Expenses</span>} action={canCost && <Button size="sm" variant="outline" onClick={() => setDialog('expense')}><Plus className="size-4" /> Add Expense</Button>} body="px-4 pt-0">{expenseTable()}</Panel>
          <Panel plain icon={<Layers />} title="Current Status" body="flex flex-col justify-between gap-5 px-4 pt-3"><Steps bike={bike} /><div className="rounded-lg bg-[#dceafb] px-4 py-3"><p className="flex items-center gap-2.5 text-[1.18rem] font-bold"><Pencil className="size-5" /> Note</p><p className="mt-1 pl-8 text-[0.95rem]">{bike.note || 'No note.'}{bike.inspection_note && <><br /><b className="font-semibold">Inspection {shortDay(bike.inspected_at)}:</b> {bike.inspection_note}</>}</p></div></Panel>
        </div>
      )}
      {tab === 'expenses' && <Panel className="mb-4" icon={<Wrench />} title="Repair Expenses" action={canCost && <Button size="sm" variant="outline" onClick={() => setDialog('expense')}><Plus className="size-4" /> Add Expense</Button>}>{expenseTable(true)}</Panel>}
      {tab === 'payments' && (
        <div className="mb-4 grid gap-4 lg:grid-cols-2">
          <Panel icon={<CreditCard />} title="Paid to Seller" action={boughtHere && <span className="flex gap-2"><Button size="sm" variant="line" onClick={() => setDialog('voucher')}><Printer className="size-4" /> Voucher</Button>{owed > 0 && <><Button size="sm" variant="line" onClick={() => setDialog('due-out')}><CalendarClock className="size-4" /> Date</Button><Button size="sm" onClick={() => setDialog('pay')}><Plus className="size-4" /> Add Payment</Button></>}</span>}>{boughtHere ? <><Payments rows={paidOut} kind="purchase_payments" names={names} /><p className="mt-2 rounded-lg bg-aqua-pale py-2 text-center font-bold">Total Paid: {npr(bike.seller_paid)} &nbsp;|&nbsp; Remaining: {npr(owed)}<DueNote left={owed} on={bike.purchase_due_date} className="mt-0.5 text-center" /></p></> : <Empty>Seller payments are kept by {name(bike.purchase_branch_id)} branch.</Empty>}</Panel>
          <Panel icon={<CreditCard />} title="Received from Buyer" note={buyer && `· ${buyer.name}`} action={bike.sale_id && Number(bike.final_price) > collected && <span className="flex gap-2"><Button size="sm" variant="line" onClick={() => setDialog('due-in')}><CalendarClock className="size-4" /> Plan / EMI</Button><Button size="sm" onClick={() => setDialog('collect')}><Plus className="size-4" /> Add Payment</Button></span>}>{bike.sale_id ? <><Payments rows={paidIn} kind="sale_payments" names={names} /><p className="mt-2 rounded-lg bg-aqua-pale py-2 text-center font-bold">Received: {npr(collected)} &nbsp;|&nbsp; Outstanding: {npr(Number(bike.final_price) - collected)}<DueNote left={Number(bike.final_price) - collected} on={bike.sale_due_date} className="mt-0.5 text-center" /></p>{plan && <div className="mt-3"><Schedule plan={plan} /></div>}</> : <Empty>This motorcycle is not sold yet.</Empty>}</Panel>
        </div>
      )}
      {tab === 'documents' && (
        <Panel className="mb-4" icon={<FileText />} title="Documents & Photos" action={mine && <span className="flex flex-wrap gap-2"><Select aria-label="Document type" className="h-8 w-52 max-lg:h-10" value={kind} onChange={setKind} options={[...DOC_KINDS.map(([value, label]) => ({ value, label: label as string })), { value: 'photo', label: 'Bike photo' }]} /><Button size="sm" busy={up} onClick={() => upload(kind)}><Plus className="size-4" /> Upload</Button></span>} body="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {docs.map((d) => (
            <div key={d.id} className="overflow-hidden rounded-lg border border-line bg-white">
              <button type="button" onClick={() => openFile(d.path)} className="block h-28 w-full bg-band" aria-label={`Open ${d.name}`}>{d.mime?.startsWith('image/') ? <Photo path={d.path} /> : <FileText className="mx-auto size-10 text-ocean-3" />}</button>
              <div className="flex items-center gap-2 px-2.5 py-2 text-[0.88rem]"><span className="min-w-0 flex-1"><b className="block truncate">{DOC_KINDS.find((k) => k[0] === d.kind)?.[1] || 'Photo'}</b><span className="block truncate text-slate">{d.name}</span></span>{(isOwner || d.branch_id === profile.branch_id) && <button type="button" aria-label={`Archive ${d.name}`} onClick={() => archive(d)} className="p-1 text-slate hover:text-danger"><Archive className="size-4" /></button>}</div>
            </div>
          ))}
          {!docs.length && <div className="col-span-full"><Empty>No files yet.</Empty></div>}
        </Panel>
      )}
      {tab === 'activity' && (
        <div className="mb-4 grid gap-4 lg:grid-cols-[1.3fr_1fr]">
          <Panel icon={<History />} title="Activity Log" body="max-h-[34rem] overflow-y-auto px-5">{audit.map((a) => <div key={a.id} className="flex gap-3 border-b border-line py-2.5 last:border-0"><i className="mt-2 size-2.5 shrink-0 rounded-full bg-aqua" /><span><b className="font-medium">{a.summary}</b><span className="block text-[0.88rem] text-slate">{dateTime(a.created_at)} · {names[a.actor_id || ''] || 'System'}</span></span></div>)}{!audit.length && <Empty />}</Panel>
          <div className="space-y-4">
            <Panel icon={<Tag />} title="Price History"><Table dense min="30rem" head={<><th>Price</th><th>From</th><th>To</th><th>Reason</th><th>By</th></>}>{prices.map((h) => <tr key={h.id}><td>{{ purchase: 'Purchase', expected: 'Selling', final: 'Final' }[h.kind]}<span className="block text-[0.82rem] text-slate">{dateTime(h.changed_at)}</span></td><td>{h.old_price ? num(h.old_price) : '—'}</td><td className="font-semibold">{num(h.new_price)}</td><td>{h.reason}</td><td>{names[h.changed_by]}</td></tr>)}</Table></Panel>
            {others.length > 0 && <Panel icon={<History />} title="Other Times We Owned It">{others.map((o) => <Link key={o.id} to={`/bikes/${o.id}`} className="flex justify-between border-b border-line py-2 last:border-0 hover:underline"><span>{o.stock_id} · {name(o.branch_id)}</span><span>{date(o.purchase_date)} · {STATUS[o.status]}</span></Link>)}</Panel>}
          </div>
        </div>
      )}

      <Card className="grid gap-1 py-1 sm:grid-cols-2 lg:grid-cols-4">
        <Foot icon={<Coins />} tone="blue" value={npr(bike.investment)} label="Total Investment" /><Foot icon={<Tag />} tone="mint" value={money(sell)} label={sold ? 'Final Selling Price' : 'Expected Selling Price'} /><Foot icon={<TrendingUp />} tone="mint" value={money(profit)} label={sold ? 'Gross Profit' : 'Expected Profit'} /><Foot icon={<Percent />} tone="mint" value={margin === null ? '—' : pct(margin)} label="Profit Margin" />
      </Card>

      {dialog === 'edit' && <EditBikeDialog bike={bike} onClose={() => setDialog(null)} />}
      {(dialog === 'expense' || editing) && <ExpenseDialog key={editing?.id} bike={bike} expense={editing || undefined} onClose={() => { setDialog(null); setEditing(null); }} />}
      {dialog === 'pay' && <PaymentDialog title="Pay seller" left={owed} due={bike.purchase_due_date} fn="ml_add_purchase_payment" target={{ purchase_id: bike.purchase_id! }} onClose={() => setDialog(null)} />}
      {dialog === 'collect' && <PaymentDialog title="Receive payment" left={Number(bike.final_price) - collected} due={bike.sale_due_date} emi={Boolean(bike.emi_count)} amount={plan?.next ? plan.next.amount - plan.next.paid : undefined} fn="ml_add_sale_payment" target={{ sale_id: bike.sale_id! }} onClose={() => setDialog(null)} />}
      {dialog === 'due-out' && <DueDateDialog title="Next payment to the seller" left={owed} due={bike.purchase_due_date} target={{ purchase_id: bike.purchase_id! }} onClose={() => setDialog(null)} />}
      {dialog === 'due-in' && <PlanDialog bike={bike} left={Number(bike.final_price) - collected} onClose={() => setDialog(null)} />}
      {dialog === 'invoice' && bike.sale_id && <InvoiceDialog saleId={bike.sale_id} onClose={() => setDialog(null)} />}
      {dialog === 'voucher' && <VoucherDialog bike={bike} onClose={() => setDialog(null)} />}
    </>
  );
}
