import { useState } from 'react';
import { ArrowRight, ChartNoAxesColumnIncreasing, ChartPie, ChartSpline, Coins, FileText, Layers, Motorbike, Percent, ShoppingCart, Store, Trophy, UsersRound, Wallet } from 'lucide-react';
import { Button, Dialog, Select } from '@/components/ui';
import { Badge, BikeThumb, Empty, ExportButton, Grid, PageHead, Panel, PeriodPicker, Pick, Stat, Table, type Tone } from '@/components/shared';
import { Donut, Dot, TwoLines } from '@/components/charts';
import { bikeName, change, live, STATUS, useApp, useBranches, useGeneralExpenses, useHeldBikes, useRows, useSoldBikes, type Bike } from '@/lib/data';
import { lastMonths, periodRange, previous, usePeriod, within, type Period } from '@/lib/period';
import { date, lakh, monthName, npr, num, pct, sum, today } from '@/lib/format';
import { runExport, type Sheet } from '@/lib/export';
import { Link } from 'react-router-dom';

const EXP = ['#0a4a94', '#0f74e6', '#19b4ea', '#27cf97', '#a5ecd8', '#9cc6fb', '#5b7fd6', '#7a9cc0', '#c7d9ea'];
const M = { kind: 'money' as const };

export default function Reports() {
  const { scope } = useApp();
  const { mine, name, inScope } = useBranches();
  const [period, setPeriod] = usePeriod();
  const all = useRows('bike_overview');
  const bought = all.filter((b) => b.purchase_id && inScope(b.purchase_branch_id));
  const held = useHeldBikes().filter((b) => b.status !== 'sold');
  const soldAll = useSoldBikes();
  const general = useGeneralExpenses();
  const people = useRows('people').filter((p) => inScope(p.branch_id) && !p.archived_at);
  const salePays = live(useRows('sale_payments'));
  const [dialog, setDialog] = useState(false);
  const [type, setType] = useState('profit');
  const [format, setFormat] = useState<'pdf' | 'excel'>('pdf');

  const figures = (p: Period, branch?: number) => {
    const at = (b: number | null | undefined) => branch === undefined || b === branch;
    const buys = bought.filter((b) => at(b.purchase_branch_id) && within(b.purchase_date, p));
    const sold = soldAll.filter((b) => at(b.sale_branch_id) && within(b.sale_date, p));
    const costs = general.filter((e) => at(e.branch_id) && within(e.expense_date, p));
    const opex = sum(costs.filter((e) => !e.withdrawal), (e) => e.amount);
    const saleCosts = sum(sold, (b) => b.sale_costs);
    const gross = sum(sold, (b) => b.gross_profit);
    return { buys, sold, costs, purchases: sum(buys, (b) => b.purchase_price), sales: sum(sold, (b) => b.final_price), gross, saleCosts, opex, expenses: opex + saleCosts, net: gross - saleCosts - opex, drawn: sum(costs.filter((e) => e.withdrawal), (e) => e.amount) };
  };
  const now = figures(period);
  const prev = previous(period);
  const was = prev && figures(prev);
  const d = (k: 'purchases' | 'sales' | 'gross' | 'expenses' | 'net') => was && change(now[k], was[k]);
  const list = scope === null ? mine : mine.filter((b) => b.id === scope);
  const byBranch = list.map((b) => ({ b, ...figures(period, b.id) }));
  const best = [...byBranch].sort((a, b) => b.gross - a.gross)[0];
  const most = [...byBranch].sort((a, b) => b.sold.length - a.sold.length)[0];
  const trend = lastMonths(6).map((m) => ({ label: monthName(m), full: `${monthName(m)} ${m.slice(0, 4)}`, purchases: sum(bought.filter((b) => b.purchase_date.startsWith(m)), (b) => b.purchase_price), sales: sum(soldAll.filter((b) => b.sale_date!.startsWith(m)), (b) => b.final_price) }));
  const top = [...now.sold].sort((a, b) => b.gross_profit! - a.gross_profit!);
  const cat = new Map<string, number>();
  now.costs.filter((e) => !e.withdrawal).forEach((e) => cat.set(e.category, (cat.get(e.category) || 0) + e.amount));
  if (now.saleCosts) cat.set('Sale Costs', now.saleCosts);
  const sortedCats = [...cat].sort((a, b) => b[1] - a[1]);
  const cats = [...sortedCats.slice(0, 5), ...(sortedCats.length > 5 ? [['Others', sum(sortedCats.slice(5), (c) => c[1])] as [string, number]] : [])].map(([n, value], i) => ({ name: n, value, color: EXP[i] }));
  const share = now.gross > 0 ? (now.gross / (now.gross + now.expenses)) * 100 : 0;

  const sub = `${scope === null ? 'All branches' : `${name(scope)} branch`}, ${periodRange(period)}`;
  const bikeCols = [{ head: 'Stock ID', get: (b: Bike) => b.stock_id }, { head: 'Bike', get: bikeName }, { head: 'Reg. No.', get: (b: Bike) => b.registration_no }];
  const REPORTS: Record<string, [string, () => Sheet[]]> = {
    profit: [`Profit Report – ${period.key === 'month' ? `${monthName(today().slice(0, 7))} ${today().slice(0, 4)}` : periodRange(period)}`, () => [{ title: 'Profit Summary', sub, columns: [{ head: 'Item', get: (r: [string, number]) => r[0] }, { head: 'Amount (NPR)', get: (r: [string, number]) => r[1], ...M }], rows: [['Sales', now.sales], ['Investment in bikes sold', sum(now.sold, (b) => b.investment)], ['Gross profit', now.gross], ['Sale costs', now.saleCosts], ['Operating expenses', now.opex], ['Net profit', now.net], ['Owner withdrawals (not an expense)', now.drawn], ['Purchases in the period', now.purchases]] }, ...REPORTS.branch[1]()]],
    branch: ['Branch-wise Sales Report', () => [{ title: 'Branch Performance', sub, columns: [{ head: 'Branch', get: (r: any) => r.b.name }, { head: 'Purchases', get: (r: any) => r.purchases, ...M }, { head: 'Sales', get: (r: any) => r.sales, ...M }, { head: 'Gross Profit', get: (r: any) => r.gross, ...M }, { head: 'Expenses', get: (r: any) => r.expenses, ...M }, { head: 'Net Profit', get: (r: any) => r.net, ...M }, { head: 'Sold', get: (r: any) => r.sold.length, kind: 'number' }], rows: byBranch, totals: ['Total', now.purchases, now.sales, now.gross, now.expenses, now.net, now.sold.length] }]],
    expenses: [`Expense Summary – ${period.key === 'month' ? 'This Month' : periodRange(period)}`, () => [{ title: 'Expenses by Category', sub, columns: [{ head: 'Category', get: (r: [string, number]) => r[0] }, { head: 'Amount (NPR)', get: (r: [string, number]) => r[1], ...M }], rows: sortedCats, totals: ['Total expenses', now.expenses] }, { title: 'Expense Records', columns: [{ head: 'Date', get: (e: any) => e.expense_date, kind: 'date' }, { head: 'Branch', get: (e: any) => name(e.branch_id) }, { head: 'Category', get: (e: any) => e.category }, { head: 'Description', get: (e: any) => e.description }, { head: 'Amount', get: (e: any) => e.amount, ...M }], rows: now.costs.filter((e) => !e.withdrawal) }]],
    bikes: ['Bike-wise Profit Report', () => [{ title: 'Bike-wise Profit', sub, columns: [...bikeCols, { head: 'Sold On', get: (b: Bike) => b.sale_date, kind: 'date' }, { head: 'Purchase', get: (b: Bike) => b.purchase_price, ...M }, { head: 'Repairs', get: (b: Bike) => b.expense_total, ...M }, { head: 'Sold', get: (b: Bike) => b.final_price, ...M }, { head: 'Gross', get: (b: Bike) => b.gross_profit, ...M }, { head: 'Net', get: (b: Bike) => b.net_profit, ...M }], rows: top, totals: ['Total', null, null, null, sum(top, (b) => b.purchase_price), sum(top, (b) => b.expense_total), now.sales, now.gross, sum(top, (b) => b.net_profit)] }]],
    stock: ['Stock Valuation Report', () => [{ title: 'Motorcycles in Stock', sub: `As of ${date(today())}`, columns: [...bikeCols, { head: 'Branch', get: (b: Bike) => name(b.branch_id) }, { head: 'Status', get: (b: Bike) => STATUS[b.status] }, { head: 'Purchased', get: (b: Bike) => b.purchase_date, kind: 'date' }, { head: 'Investment', get: (b: Bike) => b.investment, ...M }, { head: 'Expected Price', get: (b: Bike) => b.expected_price, ...M }], rows: held, totals: ['Total', null, null, null, null, null, sum(held, (b) => b.investment), sum(held, (b) => b.expected_price)] }]],
    withdrawals: ['Owner Withdrawals Report', () => [{ title: 'Owner Withdrawals', sub, columns: [{ head: 'Voucher', get: (e: any) => e.voucher_no }, { head: 'Date', get: (e: any) => e.expense_date, kind: 'date' }, { head: 'Branch', get: (e: any) => name(e.branch_id) }, { head: 'Description', get: (e: any) => e.description }, { head: 'Amount', get: (e: any) => e.amount, ...M }], rows: now.costs.filter((e) => e.withdrawal), totals: ['Total', null, null, null, now.drawn] }]],
    dues: ['Payments Due Report', () => { const o = bought.map((b) => ({ b, due: b.purchase_price - b.seller_paid })).filter((x) => x.due > 0); const r = soldAll.map((b) => ({ b, due: Number(b.final_price) - sum(salePays.filter((p) => p.sale_id === b.sale_id), (p) => p.amount) })).filter((x) => x.due > 0); const cols = [{ head: 'Stock ID', get: (x: any) => x.b.stock_id }, { head: 'Bike', get: (x: any) => bikeName(x.b) }, { head: 'Reg. No.', get: (x: any) => x.b.registration_no }, { head: 'Due (NPR)', get: (x: any) => x.due, ...M }]; return [{ title: 'To Collect from Buyers', sub: 'All time', columns: cols, rows: r, totals: ['Total', null, null, sum(r, (x) => x.due)] }, { title: 'To Pay to Sellers', columns: cols, rows: o, totals: ['Total', null, null, sum(o, (x) => x.due)] }]; }],
  };
  const everything = () => ['profit', 'bikes', 'expenses', 'withdrawals', 'stock'].flatMap((k) => REPORTS[k][1]());
  const quick: [React.ReactNode, Tone, string, number, string][] = [[<Motorbike key="i" />, 'mint', 'Bikes in Stock', held.length, 'Total Available'], [<ShoppingCart key="i" />, 'blue', 'Total Purchases', bought.length, 'Bikes'], [<UsersRound key="i" />, 'mint', 'Total Sellers', people.filter((p) => p.is_seller).length, 'Unique'], [<UsersRound key="i" />, 'amber', 'Total Buyers', people.filter((p) => p.is_buyer).length, 'Unique']];

  return (
    <>
      <PageHead crumbs={[['Reports & Analytics']]} title="Reports & Analytics" sub="Business overview, profitability, trends and performance insights." actions={<><PeriodPicker value={period} onChange={setPeriod} /><ExportButton sheets={everything} name="Business Report" /><Button className="h-11 px-5" onClick={() => setDialog(true)}><FileText className="size-5" /> Generate Report</Button></>} />
      <Grid cols="grid-cols-1 sm:grid-cols-3 xl:grid-cols-[1.16fr_1.14fr_1.13fr_1.13fr_1.12fr_0.95fr]" className="gap-2.5 [&_p]:whitespace-nowrap lg:[&_section]:gap-2.5 lg:[&_section]:px-3 lg:[&_section>span:first-child]:size-[3.5rem]">
        <Stat labelFirst icon={<ShoppingCart />} value={<span className="text-[1.14rem]">{npr(now.purchases)}</span>} label="Total Purchases" delta={d('purchases')} />
        <Stat labelFirst icon={<ChartNoAxesColumnIncreasing />} tone="mint" value={<span className="text-[1.14rem]">{npr(now.sales)}</span>} label="Total Sales" delta={d('sales')} />
        <Stat labelFirst icon={<Wallet />} tone="mint" value={<span className="text-[1.14rem]">{npr(now.gross)}</span>} label="Gross Profit" delta={d('gross')} />
        <Stat labelFirst icon={<Coins />} value={<span className="text-[1.14rem]">{npr(now.expenses)}</span>} label="Total Expenses" delta={d('expenses')} tip="Operating expenses and sale costs. Owner withdrawals are reported separately." />
        <Stat labelFirst icon={<Percent />} tone="mint" value={<span className="text-[1.14rem]">{npr(now.net)}</span>} label="Net Profit" delta={d('net')} />
        <Stat labelFirst icon={<Motorbike />} value={<span className="text-[1.14rem]">{now.sold.length}</span>} label="Bikes Sold" delta={was && change(now.sold.length, was.sold.length)} />
      </Grid>
      <div className="mb-3.5 grid gap-3 lg:grid-cols-[1.03fr_1fr_1.25fr]">
        <Panel plain icon={<ChartPie />} title="Profit Overview" body="flex flex-col justify-between px-3 pt-1 pb-2.5">
          <div className="flex items-center gap-5 px-2"><Donut className="w-[9.4rem]" data={[{ name: 'Gross Profit', value: Math.max(now.gross, 0), color: '#17ae62' }, { name: 'Total Expenses', value: now.expenses, color: '#1067de' }]} center={<><b>NPR</b><b className="text-[1.08rem]">{num(now.gross)}</b><span className="text-[0.84rem]">Gross Profit</span></>} />
            <ul className="space-y-3.5 text-[0.97rem]">{([['Gross Profit', now.gross, share, '#17ae62'], ['Total Expenses', now.expenses, now.expenses ? 100 - share : 0, '#1067de']] as const).map(([l, v, s, c]) => <li key={l} className="flex gap-2.5"><span className="mt-0.5"><Dot square color={c} /></span><span>{l}<span className="block font-medium">{npr(v)} <span className="ml-1 whitespace-nowrap">({pct(s)})</span></span></span></li>)}</ul></div>
          <div className="mt-2"><p className="flex justify-between gap-3 rounded-lg bg-[#d3f8e6] px-6 py-2 font-bold"><span>Net Profit (After Expenses)</span><span className={now.net < 0 ? 'text-danger' : 'text-[#0b7a3f]'}>{npr(now.net)}</span></p><p className="pt-1 text-center text-[0.86rem] text-navy">Owner withdrawals, kept separate: {npr(now.drawn)}</p></div>
        </Panel>
        <Panel plain icon={<ChartSpline />} title="Purchase vs Sales Trend" body="h-[14.2rem] px-3 pt-0 pb-2"><TwoLines data={trend} /></Panel>
        <Panel plain icon={<Store />} title="Branch Performance" body="px-2.5 pt-0">
          <Table min="30rem" className="lg:[&_td]:px-1.5 lg:[&_th]:px-1.5 [&_td]:text-right [&_td:first-child]:text-left [&_th]:text-right! [&_th:first-child]:text-left!" head={<><th>Branch</th><th>Purchases (NPR)</th><th>Sales (NPR)</th><th>Profit (NPR)</th><th>Bikes Sold</th></>}>
            {byBranch.map((r) => <tr key={r.b.id}><td>{r.b.name}</td><td>{num(r.purchases)}</td><td>{num(r.sales)}</td><td className="font-bold text-[#0b8a3c]">{num(r.gross)}</td><td className="pr-5!">{r.sold.length}</td></tr>)}
            <tr className="bg-[#cfe2f8] font-bold [&>td:first-child]:rounded-l-lg [&>td:last-child]:rounded-r-lg"><td>Total</td><td>{num(now.purchases)}</td><td>{num(now.sales)}</td><td>{num(now.gross)}</td><td className="pr-5!">{now.sold.length}</td></tr>
          </Table>
          {now.sold.length > 0 && <div className="mt-3 grid grid-cols-2 gap-3">{([[<Store key="i" />, 'Top Branch', `${best.b.name} (${lakh(best.gross)} Profit)`, 'bg-[#cdf5e0] text-[#0b5238]'], [<Motorbike key="i" />, 'Most Sold Branch', `${most.b.name} (${most.sold.length} Bikes)`, 'bg-[#d3e6fc] text-ocean-3']] as const).map(([icon, l, v, c]) => <p key={l} className={`flex items-center gap-3 rounded-lg px-4 py-2 text-[0.92rem] leading-snug [&_svg]:size-9 [&_svg]:shrink-0 ${c}`}>{icon}<span className="text-ink">{l}<span className="block">{v}</span></span></p>)}</div>}
        </Panel>
      </div>
      <div className="mb-3.5 grid gap-3 lg:grid-cols-[1.55fr_1fr_0.82fr]">
        <Panel plain icon={<Trophy />} title="Top 5 Bikes by Profit" body="px-2.5 pt-0 pb-2">
          <Table dense min="36rem" head={<><th>#</th><th className="pl-8!">Bike (Model)</th><th className="text-right!">Purchased (NPR)</th><th className="text-right!">Sold (NPR)</th><th className="text-right!">Expenses (NPR)</th><th className="text-right!">Profit (NPR)</th></>}>{top.slice(0, 5).map((b, i) => <tr key={b.id} className="[&>td]:text-right [&>td:nth-child(-n+2)]:text-left"><td>{i + 1}</td><td><Link to={`/bikes/${b.id}`} className="flex items-center gap-3 hover:underline"><BikeThumb path={b.photo_path} className="h-6 w-9 lg:w-9!" />{bikeName(b)}</Link></td><td>{num(b.purchase_price)}</td><td>{num(b.final_price)}</td><td>{num(b.expense_total)}</td><td className="font-bold text-[#0b8a3c]">{num(b.gross_profit)}</td></tr>)}{!top.length && <Empty span={6}>No bikes sold in this period.</Empty>}</Table>
        </Panel>
        <Panel plain icon={<Layers />} title="Expenses by Category" body="flex items-center gap-3 px-2.5"><Donut className="w-[9.5rem]" data={cats} center={<><b>NPR</b><b className="text-[1.08rem]">{num(now.expenses)}</b><span className="text-[0.86rem]">Total</span></>} /><ul className="min-w-0 flex-1 space-y-2 text-[0.88rem]">{cats.map((c) => <li key={c.name} className="flex items-center gap-2"><Dot square color={c.color} /><span className="min-w-0 flex-1 truncate">{c.name}</span><span>{pct((c.value / now.expenses) * 100)}</span></li>)}{!cats.length && <li className="text-slate">No expenses.</li>}</ul></Panel>
        <Panel plain icon={<Store />} title="Sales by Branch" body="flex items-center gap-4 px-4"><Donut className="w-[9.5rem]" data={byBranch.map((r, i) => ({ name: r.b.name, value: r.sold.length, color: ['#0a4ba8', '#1fb86c', '#45b1f8', '#f0b04c'][i % 4] }))} center={<><b className="text-[1.4rem]">{now.sold.length}</b><span className="text-[0.9rem]">Bikes Sold</span></>} /><ul className="space-y-3.5 text-[0.95rem]">{byBranch.map((r, i) => <li key={r.b.id} className="flex gap-2"><span className="mt-0.5"><Dot square color={['#0a4ba8', '#1fb86c', '#45b1f8', '#f0b04c'][i % 4]} /></span><span>{r.b.name}<span className="block">{r.sold.length} ({pct(now.sold.length ? (r.sold.length / now.sold.length) * 100 : 0)})</span></span></li>)}</ul></Panel>
      </div>
      <div className="grid gap-4 lg:grid-cols-[0.96fr_1fr]">
        <Panel plain icon={<ChartNoAxesColumnIncreasing />} title="Quick Stats" body="grid grid-cols-2 gap-2.5 px-4 pt-1 sm:grid-cols-4">{quick.map(([icon, tone, l, v, s]) => <div key={l} className="flex items-center gap-1.5 rounded-lg bg-[#e9f2fb] px-1.5 py-2.5"><Badge tone={tone} className="size-[2.7rem] [&>svg]:size-[1.4rem]">{icon}</Badge><span className="min-w-0 text-[0.8rem] leading-snug">{l}<b className="block text-[1.4rem] leading-tight">{v}</b><span className="text-navy">{s}</span></span></div>)}</Panel>
        <Panel plain icon={<FileText />} title="Recent Reports" action={<Button size="sm" variant="outline" className="h-9 bg-card" onClick={() => setDialog(true)}>View All <ArrowRight className="size-5" /></Button>} body="px-5 pt-0 pb-2">{['profit', 'branch', 'expenses', 'bikes'].map((k) => <div key={k} className="flex items-center gap-5 border-b border-line py-1.5 last:border-0"><FileText className="size-5 text-ocean-3" /><span className="min-w-0 flex-1 truncate">{REPORTS[k][0]}</span><span className="max-sm:hidden">{date(today())}</span><button type="button" aria-label={`Download ${REPORTS[k][0]} as PDF`} onClick={() => runExport('pdf', REPORTS[k][1](), REPORTS[k][0])} className="rounded-full bg-aqua-soft px-3.5 py-0.5 text-[0.88rem] font-semibold hover:brightness-95">PDF</button></div>)}</Panel>
      </div>
      <Dialog open={dialog} onClose={() => setDialog(false)} title="Generate report" sub={sub}>
        <div className="space-y-4">
          <Pick label="Period"><PeriodPicker value={period} onChange={setPeriod} /></Pick>
          <div role="radiogroup" aria-label="Report" className="grid gap-2">{Object.entries(REPORTS).map(([k, [l]]) => <button key={k} type="button" role="radio" aria-checked={type === k} onClick={() => setType(k)} className={`flex items-center gap-3 rounded-lg border px-4 py-2.5 text-left ${type === k ? 'border-aqua bg-aqua-pale font-semibold' : 'border-line bg-white'}`}><FileText className="size-5 text-ocean-3" />{l}</button>)}</div>
          <Pick label="Format"><Select value={format} onChange={(v) => setFormat(v as 'pdf')} options={[{ value: 'pdf', label: 'PDF document' }, { value: 'excel', label: 'Excel spreadsheet' }]} /></Pick>
          <div className="flex justify-end gap-3"><Button variant="line" onClick={() => setDialog(false)}>Close</Button><Button onClick={() => runExport(format, REPORTS[type][1](), REPORTS[type][0])}><FileText className="size-5" /> Download</Button></div>
        </div>
      </Dialog>
    </>
  );
}
