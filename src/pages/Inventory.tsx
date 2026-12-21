import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, Layers, LayoutGrid, List, Motorbike, Pencil, RefreshCw, ShoppingBag, Store, Wrench } from 'lucide-react';
import { Select } from '@/components/ui';
import { AddButton, bikeMatches, BikeCell, BikeThumb, BranchChip, Card, Chip, Empty, ExportButton, Grid, PageHead, Pager, ScopeSelect, SearchBox, Stat, StatusChip, Table, usePaged } from '@/components/shared';
import { BikeMenu, EditBikeDialog } from '@/components/records';
import { bikeName, change, STATUS, useApp, useBranches, useHeldBikes, type Bike, type Status } from '@/lib/data';
import { date, money, npr, sum } from '@/lib/format';
import { makePeriod, previous } from '@/lib/period';
import { cn } from '@/lib/utils';
import { useRows } from '@/lib/data';

const TABS: [Status | 'all', string][] = [['all', 'All Bikes'], ['in_stock', 'In Stock'], ['under_repair', 'Under Repair'], ['ready_for_sale', 'Ready for Sale'], ['sold', 'Sold']];
export const sellAt = (b: Bike) => b.final_price ?? b.expected_price;
export const profitOf = (b: Bike) => b.gross_profit ?? (b.expected_price ? b.expected_price - b.investment : null);
export const ProfitChip = ({ v }: { v: number | null }) => (v === null ? <span className="text-slate">—</span> : <Chip tone={v < 0 ? 'red' : 'mint'}>{npr(v)}</Chip>);

export default function Inventory() {
  const { isOwner, setScope } = useApp();
  const { name, inScope } = useBranches();
  const held = useHeldBikes();
  const all = useRows('bike_overview');
  const [tab, setTab] = useState<Status | 'all'>('all');
  const [archived, setArchived] = useState(false);
  const [q, setQ] = useState('');
  const [brand, setBrand] = useState('all');
  const [view, setView] = useState<'list' | 'grid'>('list');
  const [edit, setEdit] = useState<Bike | null>(null);

  const base = archived ? all.filter((b) => b.archived_at && inScope(b.branch_id)) : held;
  const count = (s: string) => held.filter((b) => b.status === s).length;
  const rows = base.filter((b) => (archived || tab === 'all' || b.status === tab) && (brand === 'all' || b.brand === brand) && bikeMatches(b, q)).sort((a, b) => b.purchase_date.localeCompare(a.purchase_date) || b.id - a.id);
  const p = usePaged(rows, view === 'list' ? 7 : 12);
  useEffect(() => p.setPage(1), [tab, q, brand, view, archived]); // eslint-disable-line react-hooks/exhaustive-deps
  const prev = previous(makePeriod('month'))!;
  const then = held.filter((b) => b.purchase_date <= prev.to).length;

  const sheet = () => [{
    title: 'Bike Inventory', sub: `${archived ? 'Archived' : TABS.find((t) => t[0] === tab)![1]} - ${rows.length} bikes`, rows,
    columns: [{ head: 'Stock ID', get: (b: Bike) => b.stock_id }, { head: 'Bike', get: bikeName }, { head: 'Reg. No.', get: (b: Bike) => b.registration_no }, { head: 'Branch', get: (b: Bike) => name(b.branch_id) }, { head: 'Purchased', get: (b: Bike) => b.purchase_date, kind: 'date' as const }, { head: 'Purchase Price', get: (b: Bike) => b.purchase_price, kind: 'money' as const }, { head: 'Expenses', get: (b: Bike) => b.expense_total, kind: 'money' as const }, { head: 'Investment', get: (b: Bike) => b.investment, kind: 'money' as const }, { head: 'Selling Price', get: sellAt, kind: 'money' as const }, { head: 'Profit', get: profitOf, kind: 'money' as const }, { head: 'Status', get: (b: Bike) => STATUS[b.status] }],
    totals: ['Total', null, null, null, null, sum(rows, (b) => b.purchase_price), sum(rows, (b) => b.expense_total), sum(rows, (b) => b.investment), null, null, null],
  }];

  return (
    <>
      <PageHead title="Bike Inventory" sub="Manage all purchased, reconditioned and ready-to-sell bikes across branches." actions={<><ExportButton sheets={sheet} /><AddButton to="/purchases/new">Add New Bike</AddButton></>} />
      <Grid cols="grid-cols-1 sm:grid-cols-2 lg:grid-cols-5">
        <Stat dark icon={<Motorbike />} value={held.length} label="Total Bikes" delta={change(held.length, then)} />
        <Stat icon={<Wrench />} tone="teal" value={count('under_repair')} label="Under Repair" />
        <Stat icon={<Layers />} tone="indigo" value={count('ready_for_sale')} label="Ready for Sale" />
        <Stat mint icon={<ShoppingBag />} tone="mint" value={count('sold')} label="Sold" />
        <Stat icon={<Store />} tone="teal" value={count('in_stock')} label="In Stock" />
      </Grid>
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" className="thin-scroll flex max-w-full overflow-x-auto rounded-xl border border-white bg-card shadow-card">
          {TABS.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={!archived && tab === k} onClick={() => { setTab(k); setArchived(false); }} className={cn('h-11 rounded-xl px-6 text-[1rem] whitespace-nowrap max-sm:px-4', !archived && tab === k ? 'bg-[#baf5dc] font-semibold' : 'text-navy hover:bg-band')}>{l} ({k === 'all' ? held.length : count(k)})</button>)}
          {isOwner && all.some((b) => b.archived_at) && <button type="button" role="tab" aria-selected={archived} onClick={() => setArchived(true)} className={cn('h-11 rounded-xl px-6 whitespace-nowrap', archived ? 'bg-[#baf5dc] font-semibold' : 'text-navy hover:bg-band')}>Archived</button>}
        </div>
        <div className="flex rounded-lg border border-white bg-card p-1 shadow-card">{([['grid', LayoutGrid], ['list', List]] as const).map(([v, I]) => <button key={v} type="button" aria-label={`${v} view`} aria-pressed={view === v} onClick={() => setView(v)} className={cn('grid h-9 w-15 place-items-center rounded-lg', view === v && 'btn-green text-white')}><I className="size-5" /></button>)}</div>
      </div>
      <div className="mb-4 grid items-center gap-x-5 gap-y-3 sm:grid-cols-2 lg:grid-cols-[1.75fr_1fr_1fr_1fr_auto]">
        <SearchBox value={q} onChange={setQ} placeholder="Search bike (model, reg. no., engine no.)" className="h-11" />
        <ScopeSelect className="h-11 border-white bg-card shadow-soft [&>svg:first-child]:hidden" />
        <Select aria-label="Brand" className="h-11 border-white bg-card shadow-soft" value={brand} onChange={setBrand} options={[{ value: 'all', label: 'All Brands' }, ...[...new Set(held.map((b) => b.brand))].sort().map((b) => ({ value: b, label: b }))]} />
        <Select aria-label="Status" className="h-11 border-white bg-card shadow-soft" value={tab} onChange={(v) => { setTab(v as Status); setArchived(false); }} options={TABS.map(([value, l]) => ({ value, label: value === 'all' ? 'All Status' : l }))} />
        <button type="button" onClick={() => { setQ(''); setBrand('all'); setTab('all'); setArchived(false); if (isOwner) setScope(null); }} className="flex items-center gap-2.5 px-2 text-[1.04rem] text-ocean-3 hover:underline"><RefreshCw className="size-5" /> Clear Filters</button>
      </div>
      <Card className="p-3">
        {view === 'list' ? (
          <Table min="72rem" className="lg:min-h-[25.5rem]" head={<><th>#</th><th className="pl-16!">Bike Details</th><th>Branch</th><th>Purchase Price</th><th>Total Expenses</th><th>Total Investment</th><th>Selling Price</th><th>{tab === 'sold' ? 'Profit' : 'Expected Profit'}</th><th className="text-center!">Status</th><th>Purchase Date</th><th className="text-center!">Actions</th></>}>
            {p.rows.map((b, i) => (
              <tr key={b.id}>
                <td className="font-semibold">{p.start + i + 1}</td><td><BikeCell bike={b} /></td><td><BranchChip id={b.branch_id} /></td><td>{npr(b.purchase_price)}</td><td>{npr(b.expense_total)}</td><td>{npr(b.investment)}</td><td>{money(sellAt(b))}</td><td><ProfitChip v={profitOf(b)} /></td>
                <td className="text-center"><StatusChip status={b.status} className="min-w-[6.9rem]" /></td><td className="whitespace-nowrap">{date(b.purchase_date)}</td>
                <td><span className="flex items-center justify-center gap-1.5"><Link aria-label={`View ${bikeName(b)}`} to={`/bikes/${b.id}`} className="rounded-lg bg-white p-1.5 shadow-soft"><Eye className="size-5" /></Link>{(isOwner || !b.sale_id) && <button type="button" aria-label={`Edit ${bikeName(b)}`} onClick={() => setEdit(b)} className="rounded-lg p-1.5 hover:bg-band"><Pencil className="size-[1.2rem]" /></button>}<BikeMenu bike={b} /></span></td>
              </tr>
            ))}
            {!rows.length && <Empty span={11}>{base.length ? 'No bikes match these filters.' : 'No motorcycles yet. Add the first one with “Add New Bike”.'}</Empty>}
          </Table>
        ) : (
          <div className="grid gap-4 p-1 sm:grid-cols-2 lg:grid-cols-4">
            {p.rows.map((b) => (
              <div key={b.id} className="rounded-xl border border-line bg-white p-3">
                <Link to={`/bikes/${b.id}`}><BikeThumb path={b.photo_path} className="h-36 w-full" /></Link>
                <div className="mt-2 flex items-start justify-between gap-2"><Link to={`/bikes/${b.id}`} className="min-w-0"><b className="block truncate text-[1.05rem]">{bikeName(b)}</b><span className="text-navy">{b.registration_no}</span></Link><BikeMenu bike={b} /></div>
                <div className="mt-2 flex flex-wrap gap-2"><StatusChip status={b.status} /><BranchChip id={b.branch_id} /></div>
                <div className="mt-3 flex justify-between text-[0.92rem]"><span>Investment<b className="block">{npr(b.investment)}</b></span><span className="text-right">Selling price<b className="block">{money(sellAt(b))}</b></span></div>
              </div>
            ))}
            {!rows.length && <div className="col-span-full"><Empty>No bikes match these filters.</Empty></div>}
          </div>
        )}
        <div className="mt-2 border-t border-line pb-1"><Pager p={p} noun="bikes" /></div>
      </Card>
      {edit && <EditBikeDialog bike={edit} onClose={() => setEdit(null)} />}
    </>
  );
}
