import { useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowLeftRight, ArrowRight, CalendarCheck, CalendarDays, ChartNoAxesColumnIncreasing, Check, CircleCheck, ClipboardList, Clock, Eye, FileText, Funnel, Layers, MapPin, MoreHorizontal, Network, RefreshCw, StickyNote, Truck, X } from 'lucide-react';
import { Button, Input, Menu, MenuItem, Select } from '@/components/ui';
import { AddButton, Badge, BikeCell, BikeSelect, BikeThumb, BranchSelect, DatePicker, Empty, ExportButton, Field, Grid, PageHead, Pager, Panel, Pick, Stat, Table, TransferChip, useAsk, useDefaultBranch, usePaged } from '@/components/shared';
import { options } from '@/components/records';
import { bikeName, useAction, useApp, useBranches, useHeldBikes, useRows, type Transfer } from '@/lib/data';
import { date, dateTime, today } from '@/lib/format';
import { cn } from '@/lib/utils';

const REASONS = ['For Sale (High Demand)', 'For Sale (Better Demand)', 'Buyer Waiting at Other Branch', 'Repair at Destination', 'Stock Balancing', 'Other'];
const STATES = [['all', 'All Status'], ['pending', 'Pending Approval'], ['approved', 'Approved'], ['in_transit', 'In Transit'], ['completed', 'Completed'], ['rejected', 'Rejected'], ['cancelled', 'Cancelled']];

export default function Transfers() {
  const [params, setParams] = useSearchParams();
  const { isOwner, profile } = useApp();
  const { inScope, name } = useBranches();
  const bikes = useRows('bike_overview');
  const stock = useHeldBikes().filter((b) => b.status !== 'sold' && !b.open_transfer_id).sort((a, b) => b.id - a.id);
  const all = useRows('branch_transfers').filter((t) => inScope(t.from_branch_id) || inScope(t.to_branch_id));
  const branches = useRows('branches');
  const def = useDefaultBranch();
  const [cycle, setCycle] = useState<number | null>(Number(params.get('bike')) || null);
  const bike = stock.find((b) => b.id === cycle);
  const from = String(bike?.branch_id ?? def);
  const other = String(branches.find((b) => b.active && String(b.id) !== from)?.id ?? '');
  const [toPick, setTo] = useState('');
  const to = toPick && toPick !== from ? toPick : other;
  const [f, setF] = useState({ transfer_date: today(), reason: '', note: '' });
  const [state, setState] = useState('all');
  const [act, busy] = useAction();
  const ask = useAsk();
  const bikeOf = (t: Transfer) => bikes.find((b) => b.id === t.cycle_id);
  const n = (...s: string[]) => all.filter((t) => s.includes(t.status)).length;
  const rows = all.filter((t) => state === 'all' || t.status === state).sort((a, b) => b.id - a.id);
  const p = usePaged(rows, 5);
  const sel = all.find((t) => String(t.id) === params.get('id')) ?? rows[0];
  const selBike = sel && bikeOf(sel);
  const pick = (id: number) => setParams({ id: String(id) }, { replace: true });
  const clear = () => { setCycle(null); setF({ transfer_date: today(), reason: '', note: '' }); };

  const create = async () => {
    if (!bike) return void toast.error('Select a bike.');
    if (!f.reason) return void toast.error('Choose a transfer reason.');
    const r = await act<{ id: number; transfer_no: string }>('ml_create_transfer', { ...f, cycle_id: bike.id, to_branch_id: to }, 'Transfer request created. It now waits for approval.');
    if (r) { clear(); setState('all'); pick(r.id); }
  };
  const can = (t: Transfer) => {
    const here = (b: number) => isOwner || profile.branch_id === b;
    const a: [string, string, ReactNode][] = [];
    if (t.status === 'pending' && isOwner) a.push(['approve', 'Approve', <Check key="i" />]);
    if (t.status === 'approved' && here(t.from_branch_id)) a.push(['dispatch', 'Dispatch', <Truck key="i" />]);
    if (t.status === 'in_transit' && here(t.to_branch_id)) a.push(['receive', 'Confirm Received', <CircleCheck key="i" />]);
    if (t.status === 'pending' && isOwner) a.push(['reject', 'Reject', <X key="i" />]);
    if (['pending', 'approved'].includes(t.status) && here(t.from_branch_id)) a.push(['cancel', 'Cancel Transfer', <X key="i" />]);
    return a;
  };
  const DONE: Record<string, string> = { approve: 'Transfer approved', dispatch: 'Motorcycle dispatched', receive: 'Motorcycle received', reject: 'Transfer rejected', cancel: 'Transfer cancelled' };
  const run = async (t: Transfer, action: string) => {
    let reason: string | null = '';
    if (action === 'reject' || action === 'cancel') { reason = await ask({ title: `${action === 'reject' ? 'Reject' : 'Cancel'} ${t.transfer_no}?`, reason: 'Reason', action: action === 'reject' ? 'Reject' : 'Cancel transfer', danger: true }); if (!reason) return; }
    if (action === 'receive' && !(await ask({ title: 'Confirm the motorcycle has arrived?', body: `${selBike && sel?.id === t.id ? bikeName(selBike) : t.transfer_no} moves into ${name(t.to_branch_id)} branch inventory with its full history.`, action: 'Confirm received' }))) return;
    if (await act('ml_transfer_action', { id: t.id, action, reason }, DONE[action])) pick(t.id);
  };
  const timeline = (t: Transfer): [string, string | null][] => [['Request Created', t.requested_at], ...(t.status === 'rejected' ? [['Rejected', t.closed_at] as [string, string | null]] : [['Approved', t.approved_at] as [string, string | null], ...(t.status === 'cancelled' ? [['Cancelled', t.closed_at] as [string, string | null]] : [['In Transit', t.dispatched_at], ['Received (Completed)', t.received_at]] as [string, string | null][])])];
  const sheet = () => [{ title: 'Branch Transfers', rows, columns: [{ head: 'Transfer', get: (t: Transfer) => t.transfer_no }, { head: 'Date', get: (t: Transfer) => t.transfer_date, kind: 'date' as const }, { head: 'Bike', get: (t: Transfer) => (bikeOf(t) ? bikeName(bikeOf(t)!) : '') }, { head: 'Reg. No.', get: (t: Transfer) => bikeOf(t)?.registration_no }, { head: 'Stock ID', get: (t: Transfer) => bikeOf(t)?.stock_id }, { head: 'From', get: (t: Transfer) => name(t.from_branch_id) }, { head: 'To', get: (t: Transfer) => name(t.to_branch_id) }, { head: 'Reason', get: (t: Transfer) => t.reason }, { head: 'Status', get: (t: Transfer) => STATES.find((s) => s[0] === t.status)![1] }] }];

  return (
    <>
      <PageHead crumbs={[['Branch Transfers']]} title="Branch Transfers" sub="Move motorcycles between branches with proper tracking and approval." actions={<><ExportButton sheets={sheet} /><AddButton onClick={() => { clear(); document.getElementById('new-transfer')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }}>New Transfer</AddButton></>} />
      <Grid cols="sm:grid-cols-2 lg:grid-cols-4"><Stat icon={<ArrowLeftRight />} value={all.length} label="Total Transfers" /><Stat icon={<Truck />} tone="mint" value={n('completed')} label="Completed" /><Stat icon={<Clock />} tone="amber" value={n('in_transit')} label="In Transit" /><Stat icon={<Network />} tone="indigo" value={n('pending')} label="Pending Approval" /></Grid>
      <div className="grid gap-4 lg:grid-cols-[1.26fr_1fr]">
        <div id="new-transfer" className="min-w-0"><Panel className="h-full" icon={<ArrowLeftRight />} title="Create Branch Transfer" body="px-5 pt-2.5">
          <form onSubmit={(e) => { e.preventDefault(); void create(); }} className="grid gap-x-5 gap-y-2.5 sm:grid-cols-3">
            <Pick label="Select Bike" required><BikeSelect bikes={stock} value={cycle} onChange={(b) => setCycle(b.id)} /></Pick>
            <Pick label="From Branch" required><BranchSelect disabled value={from} onChange={() => {}} /></Pick>
            <Pick label="To Branch" required><BranchSelect exclude={from} value={to} onChange={setTo} /></Pick>
            <Pick label="Transfer Date" required><DatePicker future label="Transfer date" value={f.transfer_date} onChange={(transfer_date) => setF({ ...f, transfer_date })} /></Pick>
            <Pick label="Transfer Reason" required className="sm:col-span-2"><Select value={f.reason} onChange={(reason) => setF({ ...f, reason })} placeholder="Select a reason" options={options(REASONS)} /></Pick>
            <Field label="Note" optional className="sm:col-span-3"><Input placeholder="e.g. High demand in Tulsipur, transfer for quick sale." value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
            <div className="flex justify-end gap-3 sm:col-span-3"><Button variant="white" onClick={clear}><RefreshCw className="size-5" /> Clear</Button><Button type="submit" busy={busy} className="px-6"><ArrowLeftRight className="size-5" /> Create Transfer</Button></div>
          </form>
        </Panel></div>
        <Panel icon={<Layers />} title="Transfer Workflow" body="flex items-center px-6 max-sm:px-3">
          <ol className="flex w-full justify-between gap-1 text-center">
            {([[<FileText key="i" />, 'indigo', 'Request', 'Create transfer request'], [<CircleCheck key="i" />, 'mint', 'Approval', 'Approve by authorized user'], [<Truck key="i" />, 'blue', 'In Transit', 'Bike is being transferred'], [<MapPin key="i" />, 'mint', 'Received', 'Confirm receipt at destination']] as const).map(([icon, tone, t, s], i) => <li key={t} className="contents">{i > 0 && <ArrowRight className="mt-7 size-7 shrink-0 text-ocean-3 max-sm:mt-4 max-sm:size-4" strokeWidth={1.6} />}<span className="flex w-28 flex-col items-center"><Badge tone={tone} className="size-[5rem] max-sm:size-12 max-sm:[&>svg]:size-6">{icon}</Badge><b className="mt-2.5 text-[1.12rem] max-sm:text-[0.9rem]">{t}</b><span className="mt-1 text-[0.95rem] leading-snug text-navy max-sm:text-[0.78rem]">{s}</span></span></li>)}
          </ol>
        </Panel>
        <Panel icon={<ClipboardList />} title="Transfer Records" action={<Select aria-label="Status" icon={<Funnel />} className="w-48 border-[#2bb98a] bg-card" value={state} onChange={(v) => { setState(v); p.setPage(1); }} options={STATES.map(([value, label]) => ({ value, label }))} />} body="px-3 pt-0 pb-3">
          <Table dense min="50rem" head={<><th>#</th><th className="pl-12!">Bike (Reg. No.)</th><th>From Branch</th><th /><th>To Branch</th><th>Transfer Date</th><th className="text-center!">Status</th><th>Actions</th></>}>
            {p.rows.map((t, i) => { const acts = can(t); return (
              <tr key={t.id} className={cn(sel?.id === t.id && 'bg-[#e6f1fc]')}><td className="font-semibold">{p.start + i + 1}</td><td><BikeCell bike={bikeOf(t)} paren /></td><td>{name(t.from_branch_id)}</td><td><ArrowRight className="size-5" /></td><td>{name(t.to_branch_id)}</td><td className="whitespace-nowrap">{date(t.transfer_date)}</td><td className="text-center"><TransferChip status={t.status} /></td>
                <td><span className="flex gap-1.5"><button type="button" aria-label={`View ${t.transfer_no}`} onClick={() => pick(t.id)} className="p-1"><Eye className="size-5" /></button><Menu trigger={<button type="button" aria-label={`Actions for ${t.transfer_no}`} className="p-1"><MoreHorizontal className="size-5" /></button>}><MenuItem onSelect={() => pick(t.id)}><Eye /> View details</MenuItem>{acts.map(([k, l, icon]) => <MenuItem key={k} danger={k === 'reject' || k === 'cancel'} onSelect={() => run(t, k)}>{icon} {l}</MenuItem>)}</Menu></span></td></tr>
            ); })}
            {!rows.length && <Empty span={8}>No transfers {state === 'all' ? 'yet' : 'with this status'}.</Empty>}
          </Table>
          <Pager p={p} noun="transfers" />
        </Panel>
        <Panel icon={<FileText />} title="Transfer Details" action={sel && <TransferChip status={sel.status} />}>
          {!sel ? <Empty>Select a transfer to see its details.</Empty> : (
            <div className="grid gap-5 sm:grid-cols-[1.45fr_1fr]">
              <div className="min-w-0">
                <div className="mb-3 flex gap-3 border-b border-line pb-3 max-sm:flex-col"><div className="rounded-lg bg-[#e3e7ea] p-1"><BikeThumb path={selBike?.photo_path} className="h-20 w-28 max-sm:w-full" /></div><div className="min-w-0 text-[0.84rem] leading-relaxed"><b className="text-[1.18rem]">{selBike ? bikeName(selBike) : 'Motorcycle'}</b>{selBike && <><p>Reg. No.: {selBike.registration_no}</p><p className="break-all">Chassis: {selBike.chassis_no || '—'}</p><p className="break-all">Engine: {selBike.engine_no || '—'}</p></>}</div></div>
                <dl className="space-y-2 text-[0.97rem]">{([[<MapPin key="i" />, 'From Branch', `${name(sel.from_branch_id)} Branch`], [<MapPin key="i" />, 'To Branch', `${name(sel.to_branch_id)} Branch`], [<CalendarDays key="i" />, 'Transfer Date', date(sel.transfer_date)], [<CalendarCheck key="i" />, 'Completed Date', date(sel.received_at)], [<CircleCheck key="i" />, 'Reason', sel.reason], ...(sel.note ? [[<StickyNote key="i" />, 'Note', sel.note]] : []), ...(sel.close_reason ? [[<X key="i" />, 'Closed because', sel.close_reason]] : [])] as [ReactNode, string, string][]).map(([icon, k, v]) => <div key={k} className="flex items-start gap-3 [&_svg]:size-5 [&_svg]:shrink-0">{icon}<dt className="w-30 shrink-0 font-semibold">{k}</dt><span>:</span><dd className="min-w-0 pl-2">{v}</dd></div>)}</dl>
              </div>
              <div className="rounded-xl border border-[#7fdcbd] bg-[#f0faf8] p-3.5">
                <p className="mb-3 flex items-center gap-1.5 text-[0.98rem] whitespace-nowrap font-bold"><ChartNoAxesColumnIncreasing className="size-5 text-aqua-ink" /> Transfer Timeline</p>
                <ol>{timeline(sel).map(([l, at], i, a) => <li key={l} className="relative flex gap-3 pb-4 last:pb-0">{i < a.length - 1 && <i className={cn('absolute top-6 bottom-0 left-[0.8rem] w-0.5', a[i + 1][1] ? 'bg-[#12a676]' : 'bg-line')} />}<span className={cn('z-1 grid size-[1.7rem] shrink-0 place-items-center rounded-full', at ? 'btn-green text-white' : 'border-2 border-[#b7cbe0] bg-card')}>{at && <Check className="size-4" strokeWidth={3} />}</span><span className="text-[0.94rem] leading-snug"><b className="font-semibold">{l}</b><span className="block text-[0.88rem] text-navy">{at ? dateTime(at) : 'Waiting'}</span></span></li>)}</ol>
              </div>
              {can(sel).length > 0 && <div className="flex flex-wrap justify-end gap-3 sm:col-span-2">{[...can(sel)].reverse().map(([k, l, icon]) => <Button key={k} busy={busy} variant={k === 'reject' || k === 'cancel' ? 'line' : 'green'} onClick={() => run(sel, k)} className="[&_svg]:size-5">{icon} {l}</Button>)}</div>}
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}
