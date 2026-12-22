import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BellRing, ChartNoAxesColumnIncreasing, Coins, Info, Layers, MapPin, Motorbike, ShoppingBag, TrendingUp, Wallet, Wrench } from 'lucide-react';
import { Tip } from '@/components/ui';
import { BikeCell, BranchChip, Card, Delta, Empty, Grid, PeriodPicker, Stat, StatusChip, Table } from '@/components/shared';
import { Donut, Dot, TrendArea } from '@/components/charts';
import { BikeMenu } from '@/components/records';
import { change, dueTone, live, useApp, useBranches, useGeneralExpenses, useHeldBikes, useRows, useSoldBikes } from '@/lib/data';
import { lastMonths, previous, usePeriod, within } from '@/lib/period';
import { monthName, npr, num, sum } from '@/lib/format';

const COLORS = ['#16476b', '#1f9ee6', '#52bdfb', '#25d99f', '#86c9ea', '#7a9cc0'];

export default function Dashboard() {
  const { profile, scope } = useApp();
  const { mine, name, inScope } = useBranches();
  const [period, setPeriod] = usePeriod();
  const prev = previous(period);
  const held = useHeldBikes();
  const allSold = useSoldBikes();
  const everything = useRows('bike_overview');
  const general = useGeneralExpenses();

  const stock = held.filter((b) => b.status !== 'sold');
  const of = (s: string) => stock.filter((b) => b.status === s).length;
  const sold = allSold.filter((b) => within(b.sale_date, period));
  const before = prev && allSold.filter((b) => within(b.sale_date, prev));
  const revenue = sum(sold, (b) => b.final_price);
  const profit = sum(sold, (b) => b.gross_profit);
  const spent = general.filter((e) => within(e.expense_date, period));
  const withdrawn = sum(spent.filter((e) => e.withdrawal), (e) => e.amount);
  const spentTotal = sum(spent, (e) => e.amount);
  const stockOn = (d: string) => everything.filter((b) => !b.archived_at && inScope(b.branch_id) && b.purchase_date <= d && (!b.sale_date || b.sale_date > d)).length;

  const trend = useMemo(() => lastMonths(9).map((m) => {
    const rows = allSold.filter((b) => b.sale_date!.startsWith(m));
    return { label: monthName(m), full: `${monthName(m)} ${m.slice(0, 4)}`, sales: sum(rows, (b) => b.final_price), profit: sum(rows, (b) => b.gross_profit) };
  }), [allSold]);

  const status = [
    { name: 'In Stock', value: of('in_stock'), color: '#014562' }, { name: 'Under Repair', value: of('under_repair'), color: '#1f9ee6' },
    { name: 'Ready for Sale', value: of('ready_for_sale'), color: '#22dfa6' }, { name: 'Sold', note: period.key === 'month' ? '(This Month)' : '(Period)', value: sold.length, color: '#a3dafb' },
  ];
  const totalBikes = sum(status, (s) => s.value);

  const groups = new Map<string, number>();
  spent.forEach((e) => { const k = ['Electricity', 'Internet'].includes(e.category) ? 'Utilities' : e.category; groups.set(k, (groups.get(k) || 0) + e.amount); });
  const sorted = [...groups].sort((a, b) => b[1] - a[1]);
  const others = sum(sorted.slice(5), (x) => x[1]);
  const expenses = [...sorted.slice(0, 5), ...(others ? [['Others', others] as [string, number]] : [])].map(([n, value], i) => ({ name: n, value, color: COLORS[i] }));

  const recent = [...everything].filter((b) => !b.archived_at && inScope(b.branch_id)).sort((a, b) => b.purchase_date.localeCompare(a.purchase_date) || b.id - a.id).slice(0, 4);
  const salePaid = live(useRows('sale_payments'));
  const buyerDues = allSold.map((b) => ({ left: Number(b.final_price) - sum(salePaid.filter((p) => p.sale_id === b.sale_id), (p) => p.amount), on: b.sale_due_date })).filter((d) => d.left > 0);
  const sellerDues = everything.filter((b) => b.purchase_id && inScope(b.purchase_branch_id) && b.purchase_price > b.seller_paid).map((b) => ({ left: b.purchase_price - b.seller_paid, on: b.purchase_due_date }));
  const urgent = (rows: { left: number; on: string | null }[]) => { const late = rows.filter((d) => dueTone(d.on) === 'late'); const soon = rows.filter((d) => dueTone(d.on) === 'soon'); return { late: late.length, lateSum: sum(late, (d) => d.left), soon: soon.length, soonSum: sum(soon, (d) => d.left) }; };
  const fromBuyers = urgent(buyerDues), toSellers = urgent(sellerDues);
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', timeZone: 'Asia/Kathmandu' }).format(new Date()));
  const branches = scope === null ? mine : mine.filter((b) => b.id === scope);

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[1.8rem] leading-tight font-bold tracking-[-0.03em]">Good {hour < 12 ? 'Morning' : hour < 17 ? 'Afternoon' : 'Evening'}, {profile.full_name.split(' ')[0]}! 👋</h1>
          <p className="text-[1.06rem] text-navy">Here's the complete business overview of {scope === null ? 'both branches' : `${name(scope)} branch`}.</p>
        </div>
        <PeriodPicker split value={period} onChange={setPeriod} />
      </div>

      {(fromBuyers.late + fromBuyers.soon + toSellers.late + toSellers.soon > 0) && (
        <div role="status" className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-xl border border-[#f3d39b] bg-[#fff7e8] px-4 py-2.5 text-[0.95rem]">
          <span className="flex items-center gap-2 font-bold text-[#8a5200]"><BellRing className="size-5" /> Payments to follow up</span>
          {fromBuyers.late + fromBuyers.soon > 0 && <Link to="/dues?tab=buyer" className="hover:underline">From buyers: {fromBuyers.late > 0 && <b className="text-danger">{fromBuyers.late} overdue ({npr(fromBuyers.lateSum)})</b>}{fromBuyers.late > 0 && fromBuyers.soon > 0 && ', '}{fromBuyers.soon > 0 && <b className="text-[#b26a00]">{fromBuyers.soon} due within 3 days ({npr(fromBuyers.soonSum)})</b>} →</Link>}
          {toSellers.late + toSellers.soon > 0 && <Link to="/dues?tab=seller" className="hover:underline">To sellers: {toSellers.late > 0 && <b className="text-danger">{toSellers.late} overdue ({npr(toSellers.lateSum)})</b>}{toSellers.late > 0 && toSellers.soon > 0 && ', '}{toSellers.soon > 0 && <b className="text-[#b26a00]">{toSellers.soon} due within 3 days ({npr(toSellers.soonSum)})</b>} →</Link>}
        </div>
      )}
      <Grid cols="sm:grid-cols-2 lg:grid-cols-4" className="mb-3.5">
        <Stat icon={<Motorbike />} tone="mint" value={totalBikes} label="Total Bikes" delta={prev && change(stockOn(period.to), stockOn(prev.to))} tip="Bikes in hand, plus those sold in this period" />
        <Stat dark icon={<Wrench />} value={of('under_repair')} label="Under Reconditioning" />
        <Stat icon={<Layers />} tone="indigo" value={of('ready_for_sale')} label="Ready for Sale" />
        <Stat dark icon={<ShoppingBag />} value={sold.length} label="Bikes Sold" delta={before && change(sold.length, before.length)} />
        <Stat icon={<Wallet />} value={npr(sum(sold, (b) => b.investment))} label="Total Investment" tip="Purchase price and repairs of the bikes sold in this period" />
        <Stat icon={<TrendingUp />} tone="mint" value={npr(revenue)} label="Total Sales Revenue" />
        <Stat mint icon={<ChartNoAxesColumnIncreasing />} tone="mint" value={npr(profit)} label={<span className="flex flex-wrap items-center gap-2">Gross Profit <Delta value={before && change(profit, sum(before, (b) => b.gross_profit))} /></span>} tip="Sales revenue minus total investment" />
        <Stat icon={<Coins />} value={npr(spentTotal)} label={<span className="flex items-center gap-2">Total Expenses <Tip text={<>Operating expenses {npr(spentTotal - withdrawn)}<br />Owner withdrawals {npr(withdrawn)}<br />Bike repairs are counted in the investment, not here.</>}><button type="button" aria-label="What is included"><Info className="size-[1.1rem]" /></button></Tip></span>} />
      </Grid>

      <Grid cols="lg:grid-cols-[1.74fr_1fr_1fr]">
        <Card className="p-4 pl-5">
          <div className="flex items-center justify-between"><h2 className="text-[1.36rem] font-bold tracking-[-0.02em]">Sales &amp; Profit Trend</h2><p className="flex gap-5 font-semibold"><span className="flex items-center gap-2"><Dot color="#014562" /> Sales</span><span className="flex items-center gap-2"><Dot color="#12dca0" /> Profit</span></p></div>
          <div className="h-[12.4rem]"><TrendArea data={trend} /></div>
        </Card>
        <Card className="p-4">
          <h2 className="text-[1.3rem] font-bold tracking-[-0.02em]">Bike Status <span className="text-[1.04rem] font-normal">(Total: {totalBikes})</span></h2>
          <div className="mt-5 flex items-center gap-4">
            <Donut className="w-[8.8rem]" thick="68%" data={status} center={<><b className="text-[1.95rem] leading-none">{totalBikes}</b><span className="font-semibold">Bikes</span></>} />
            <ul className="min-w-0 flex-1 space-y-3.5 text-[0.95rem]">{status.map((s) => <li key={s.name} className="flex items-center gap-2.5"><Dot color={s.color} /><span className="flex-1 leading-tight">{s.name} <small className="text-[0.82rem] whitespace-nowrap">{s.note}</small></span><b className="font-bold">{s.value}</b></li>)}</ul>
          </div>
        </Card>
        <Card className="p-4">
          <h2 className="mb-1 text-[1.3rem] font-bold tracking-[-0.02em]">Branch Performance</h2>
          {branches.map((b) => {
            const rows = sold.filter((s) => s.sale_branch_id === b.id);
            const gp = sum(rows, (x) => x.gross_profit);
            return (
              <Link to="/reports" key={b.id} className="flex items-center gap-2 border-b border-line py-2.5 last:border-0">
                <MapPin className="size-6 shrink-0 text-ocean-3" />
                <span className="min-w-0 flex-1"><b className="block font-semibold">{b.name} Branch</b><span className="text-[0.88rem] whitespace-nowrap text-navy">Inventory: {stock.filter((s) => s.branch_id === b.id).length} | Sold: {rows.length}</span></span>
                <span className="rounded-lg bg-aqua-pale px-2.5 py-2 text-center leading-tight"><b className="block whitespace-nowrap">{npr(gp)}</b><span className="block text-[0.9rem]">Profit</span><Delta value={before && change(gp, sum(before.filter((x) => x.sale_branch_id === b.id), (x) => x.gross_profit))} /></span>
              </Link>
            );
          })}
        </Card>
      </Grid>

      <Grid cols="lg:grid-cols-[1.91fr_1fr]" className="mb-0">
        <Card className="p-4 pb-2">
          <div className="mb-2 flex items-center justify-between"><h2 className="text-[1.36rem] font-bold tracking-[-0.02em]">Recent Bike Records</h2><Link to="/bikes" className="flex items-center gap-2 text-ocean-3 hover:underline">View All <ArrowRight className="size-5" /></Link></div>
          <Table dense min="50rem" head={<><th>#</th><th className="pl-12!">Bike Details</th><th>Branch</th><th>Purchase Price</th><th>Total Expenses</th><th>Investment</th><th>Selling Price</th><th className="text-center!">Status</th><th><span className="sr-only">Actions</span></th></>}>
            {recent.map((b, i) => (
              <tr key={b.id}><td className="font-bold">{i + 1}</td><td><BikeCell bike={b} /></td><td><BranchChip id={b.branch_id} /></td><td>{npr(b.purchase_price)}</td><td>{npr(b.expense_total)}</td><td>{npr(b.investment)}</td><td>{b.final_price || b.expected_price ? npr(b.final_price ?? b.expected_price) : 'Not set'}</td><td className="text-center"><StatusChip status={b.status} className="min-w-[5.9rem]" /></td><td className="pr-0!"><BikeMenu bike={b} /></td></tr>
            ))}
            {!recent.length && <Empty span={9}>No motorcycles yet. <Link className="font-semibold text-aqua-ink underline" to="/purchases/new">Register the first purchase</Link></Empty>}
          </Table>
        </Card>
        <Card className="p-4">
          <h2 className="text-[1.36rem] font-bold tracking-[-0.02em]">Expense Overview <span className="text-[1.04rem] font-normal">({period.key === 'month' ? 'This Month' : 'Period'})</span></h2>
          <div className="mt-5 flex items-center gap-4 max-sm:flex-col">
            <Donut className="w-[10.8rem]" data={expenses} center={<><b className="text-[1.12rem]">NPR</b><b className="text-[1.35rem]">{num(spentTotal)}</b><span>Total</span></>} />
            <ul className="w-full min-w-0 flex-1 space-y-2.5 text-[0.97rem]">{expenses.map((e) => <li key={e.name} className="flex items-center gap-3"><Dot color={e.color} /><span className="flex-1 leading-tight">{e.name} {e.name === 'Utilities' && <small className="text-[0.82rem]">(Electricity, Internet)</small>}</span><b className="font-bold tabular-nums">{num(e.value)}</b></li>)}{!expenses.length && <li className="text-slate">No expenses in this period.</li>}</ul>
          </div>
        </Card>
      </Grid>
    </>
  );
}
