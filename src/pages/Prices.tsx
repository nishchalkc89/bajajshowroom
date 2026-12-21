import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CircleAlert, History, Pencil, Tag, Tags, TrendingUp, Wallet } from 'lucide-react';
import { Button, Select } from '@/components/ui';
import { BikeCell, bikeMatches, BranchChip, Chip, Empty, ExportButton, Grid, PageHead, Pager, Panel, PeriodPicker, SearchBox, Stat, StatusChip, Table, usePaged } from '@/components/shared';
import { BikeMenu, PriceDialog } from '@/components/records';
import { bikeName, useApp, useBranches, useHeldBikes, useRows, type Bike, type PriceChange } from '@/lib/data';
import { usePeriod } from '@/lib/period';
import { date, dateTime, isoDay, money, npr, num, pct, sum } from '@/lib/format';

const KIND = { purchase: 'Purchase Price', expected: 'Expected Price', final: 'Final Price' };

export default function Prices() {
  const { names } = useApp();
  const { inScope, name } = useBranches();
  const bikes = useRows('bike_overview');
  const stock = useHeldBikes().filter((b) => b.status !== 'sold');
  const history = useRows('price_history').filter((h) => inScope(h.branch_id));
  const [q, setQ] = useState('');
  const [show, setShow] = useState('all');
  const [kind, setKind] = useState('all');
  const [period, setPeriod] = usePeriod('quarter');
  const [edit, setEdit] = useState<Bike | null>(null);
  const priced = stock.filter((b) => b.expected_price);
  const profit = (b: Bike) => (b.expected_price ? b.expected_price - b.investment : null);
  const rows = stock.filter((b) => bikeMatches(b, q) && (show === 'all' || (show === 'unpriced' ? !b.expected_price : (profit(b) ?? 0) < 0))).sort((a, b) => b.id - a.id);
  const p = usePaged(rows, 7);
  const bikeOf = (id: number) => bikes.find((b) => b.id === id);
  const log = history.filter((h) => (kind === 'all' || h.kind === kind) && isoDay(h.changed_at) >= period.from && isoDay(h.changed_at) <= period.to && (!q || (bikeOf(h.cycle_id) && bikeMatches(bikeOf(h.cycle_id)!, q)))).sort((a, b) => b.changed_at.localeCompare(a.changed_at) || b.id - a.id);
  const h = usePaged(log, 8);
  const sheets = () => [
    { title: 'Selling Prices', sub: `${rows.length} bikes in stock`, rows, columns: [{ head: 'Stock ID', get: (b: Bike) => b.stock_id }, { head: 'Bike', get: bikeName }, { head: 'Reg. No.', get: (b: Bike) => b.registration_no }, { head: 'Branch', get: (b: Bike) => name(b.branch_id) }, { head: 'Purchase', get: (b: Bike) => b.purchase_price, kind: 'money' as const }, { head: 'Investment', get: (b: Bike) => b.investment, kind: 'money' as const }, { head: 'Expected Price', get: (b: Bike) => b.expected_price, kind: 'money' as const }, { head: 'Expected Profit', get: profit, kind: 'money' as const }] },
    { title: 'Price History', sub: `${date(period.from)} to ${date(period.to)}`, rows: log, columns: [{ head: 'Date', get: (x: PriceChange) => x.changed_at, kind: 'date' as const }, { head: 'Bike', get: (x: PriceChange) => (bikeOf(x.cycle_id) ? `${bikeName(bikeOf(x.cycle_id)!)} ${bikeOf(x.cycle_id)!.registration_no}` : '') }, { head: 'Type', get: (x: PriceChange) => KIND[x.kind] }, { head: 'Old', get: (x: PriceChange) => x.old_price, kind: 'money' as const }, { head: 'New', get: (x: PriceChange) => x.new_price, kind: 'money' as const }, { head: 'Reason', get: (x: PriceChange) => x.reason }, { head: 'By', get: (x: PriceChange) => names[x.changed_by] }] },
  ];
  return (
    <>
      <PageHead crumbs={[['Price Management']]} title="Price Management" sub="Purchase, expected and final prices of every motorcycle, with each change on record." actions={<><PeriodPicker value={period} onChange={setPeriod} /><ExportButton sheets={sheets} name="Prices" /></>} />
      <Grid cols="sm:grid-cols-2 lg:grid-cols-4">
        <Stat dark icon={<Tags />} value={`${priced.length} / ${stock.length}`} label="Bikes Priced" />
        <Stat icon={<CircleAlert />} tone="amber" value={stock.length - priced.length} label="Waiting for a Price" />
        <Stat icon={<Wallet />} value={npr(sum(priced, (b) => b.expected_price))} label="Expected Sales Value" />
        <Stat mint icon={<TrendingUp />} tone="mint" value={npr(sum(priced, profit))} label="Expected Profit" />
      </Grid>
      <div className="grid items-start gap-3.5 lg:grid-cols-1">
        <Panel icon={<Tag />} title="Selling Prices" action={<div className="flex flex-wrap gap-3 max-sm:w-full"><SearchBox value={q} onChange={setQ} placeholder="Bike or reg. no." className="w-60 max-sm:w-full" /><Select aria-label="Show" className="w-44 bg-card max-sm:w-full" value={show} onChange={setShow} options={[{ value: 'all', label: 'All in stock' }, { value: 'unpriced', label: 'Not priced yet' }, { value: 'loss', label: 'Below cost' }]} /></div>}>
          <Table min="58rem" head={<><th>#</th><th className="pl-16!">Bike Details</th><th>Branch</th><th>Purchase Price</th><th>Investment</th><th>Expected Price</th><th>Expected Profit</th><th>Status</th><th>Action</th></>}>
            {p.rows.map((b, i) => { const v = profit(b); return (
              <tr key={b.id}><td className="font-semibold">{p.start + i + 1}</td><td><BikeCell bike={b} /></td><td><BranchChip id={b.branch_id} /></td><td>{npr(b.purchase_price)}</td><td>{npr(b.investment)}</td><td className="font-bold">{b.expected_price ? money(b.expected_price) : <Chip tone="amber">Not set</Chip>}</td><td>{v === null ? '—' : <Chip tone={v < 0 ? 'red' : 'mint'}>{npr(v)} · {pct((v / b.investment) * 100)}</Chip>}</td><td><StatusChip status={b.status} /></td><td><span className="flex items-center"><Button size="sm" variant="outline" onClick={() => setEdit(b)}><Pencil className="size-4" /> {b.expected_price ? 'Change' : 'Set'}</Button><BikeMenu bike={b} /></span></td></tr>
            ); })}
            {!rows.length && <Empty span={9}>No bikes match.</Empty>}
          </Table>
          <Pager p={p} noun="bikes" />
        </Panel>
        <Panel icon={<History />} title="Price History" action={<Select aria-label="Price type" className="w-44 bg-card" value={kind} onChange={setKind} options={[{ value: 'all', label: 'All Prices' }, ...Object.entries(KIND).map(([value, label]) => ({ value, label }))]} />}>
          <div className="lg:grid lg:grid-cols-2 lg:gap-x-10">{h.rows.map((x) => { const b = bikeOf(x.cycle_id); return (
            <div key={x.id} className="flex items-start justify-between gap-3 border-b border-line py-2.5 last:border-0">
              <span className="min-w-0"><Link to={`/bikes/${x.cycle_id}`} className="font-semibold hover:underline">{b ? `${bikeName(b)} · ${b.registration_no}` : 'Bike'}</Link><span className="block text-[0.92rem] text-navy">{x.reason}</span><span className="text-[0.85rem] text-slate">{dateTime(x.changed_at)} · {names[x.changed_by]}</span></span>
              <span className="shrink-0 text-right"><Chip tone={x.kind === 'final' ? 'mint' : x.kind === 'expected' ? 'blue' : 'grey'}>{KIND[x.kind]}</Chip><b className="mt-1 block whitespace-nowrap">{x.old_price && <s className="mr-2 font-normal text-slate">{num(x.old_price)}</s>}{npr(x.new_price)}</b></span>
            </div>
          ); })}</div>
          {!log.length && <Empty>No price changes in this period.</Empty>}
          <Pager p={h} noun="changes" />
        </Panel>
      </div>
      {edit && <PriceDialog bike={edit} onClose={() => setEdit(null)} />}
    </>
  );
}
