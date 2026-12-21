import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowRight, ChartNoAxesColumnIncreasing, CircleDollarSign, FileText, Layers, Pencil, Percent, Plus, RefreshCw, Settings, Trash2, Wrench } from 'lucide-react';
import { Button, Input, Select } from '@/components/ui';
import { BikeCell, BikeSelect, bikeMatches, BranchChip, BranchSelect, Chip, DatePicker, Empty, ExportButton, Field, Grid, matches, MoneyInput, PageHead, Pager, Panel, PeriodPicker, Pick, ReceiptInput, SearchBox, Stat, Table, useDefaultBranch, usePaged } from '@/components/shared';
import { Donut, Dot, MonthBars } from '@/components/charts';
import { blankExpense, ExpenseDialog, useVoid } from '@/components/records';
import { bikeName, change, live, useAction, useApp, useBranches, useHeldBikes, useRows, type BikeExpense } from '@/lib/data';
import { openFile } from '@/lib/files';
import { lastMonths, previous, usePeriod, within } from '@/lib/period';
import { date, monthName, npr, num, pct, sum } from '@/lib/format';

const COLORS = ['#16527a', '#45b1f8', '#3ddbb0', '#86e6c0', '#a9e8d8'];

export default function Repairs() {
  const [params] = useSearchParams();
  const { isOwner, profile } = useApp();
  const { inScope, name } = useBranches();
  const [period, setPeriod] = usePeriod();
  const bikes = useRows('bike_overview');
  const held = useHeldBikes();
  const cats = [...useRows('expense_categories')].sort((a, b) => a.sort - b.sort);
  const all = live(useRows('bike_expenses')).filter((e) => inScope(e.branch_id));
  const def = useDefaultBranch();
  const openBikes = held.filter((b) => b.status !== 'sold').sort((a, b) => b.id - a.id);
  const [cycle, setCycle] = useState<number | null>(Number(params.get('bike')) || null);
  const [f, setF] = useState(blankExpense());
  const [editing, setEditing] = useState<BikeExpense | null>(null);
  const [more, setMore] = useState(false);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('all');
  const [act, busy] = useAction();
  const remove = useVoid();
  const bike = bikes.find((b) => b.id === cycle);
  const bikeOf = (id: number) => bikes.find((b) => b.id === id);
  const catName = (id: number) => cats.find((c) => c.id === id)?.name ?? '—';

  const rows = all.filter((e) => within(e.expense_date, period));
  const total = sum(rows, (e) => e.amount);
  const prev = previous(period);
  const touched = [...new Set(rows.map((e) => e.cycle_id))];
  const basis = sum(touched, (id) => bikeOf(id)?.purchase_price);
  const by = cats.map((c) => ({ name: c.name, value: sum(rows.filter((e) => e.category_id === c.id), (e) => e.amount) })).filter((c) => c.value).sort((a, b) => b.value - a.value);
  const rest = by.filter((c) => c.name !== 'Others');
  const tail = sum(rest.slice(4), (c) => c.value) + (by.find((c) => c.name === 'Others')?.value || 0);
  const slices = [...rest.slice(0, 4), ...(tail ? [{ name: 'Others', value: tail }] : [])].map((s, i) => ({ ...s, color: COLORS[i] }));
  const trend = lastMonths(6).map((m) => ({ label: monthName(m), full: `${monthName(m)} ${m.slice(0, 4)}`, value: sum(all.filter((e) => e.expense_date.startsWith(m)), (e) => e.amount) }));

  const list = rows.filter((e) => { const b = bikeOf(e.cycle_id); return (cat === 'all' || String(e.category_id) === cat) && (matches(q, e.description, e.supplier) || (b && bikeMatches(b, q))); }).sort((a, b) => b.expense_date.localeCompare(a.expense_date) || b.id - a.id);
  const p = usePaged(list, more ? 15 : 5);
  const submit = async () => {
    if (!cycle) return void toast.error('Select a bike.');
    if (!f.category_id) return void toast.error('Choose an expense category.');
    if (await act('ml_save_bike_expense', { ...f, cycle_id: cycle }, 'Expense added')) setF(blankExpense());
  };
  const sheet = () => [{ title: 'Repair Expenses', sub: `${date(period.from)} to ${date(period.to)}`, rows: list, columns: [{ head: 'Date', get: (e: BikeExpense) => e.expense_date, kind: 'date' as const }, { head: 'Bike', get: (e: BikeExpense) => (bikeOf(e.cycle_id) ? bikeName(bikeOf(e.cycle_id)!) : '') }, { head: 'Reg. No.', get: (e: BikeExpense) => bikeOf(e.cycle_id)?.registration_no }, { head: 'Category', get: (e: BikeExpense) => catName(e.category_id) }, { head: 'Description', get: (e: BikeExpense) => e.description }, { head: 'Supplier', get: (e: BikeExpense) => e.supplier }, { head: 'Branch', get: (e: BikeExpense) => name(e.branch_id) }, { head: 'Amount', get: (e: BikeExpense) => e.amount, kind: 'money' as const }], totals: ['Total', null, null, null, null, null, null, sum(list, (e) => e.amount)] }];

  return (
    <>
      <PageHead crumbs={[['Repair & Expenses']]} title="Repair & Expenses Management" sub="Track and manage all reconditioning, repair and service expenses for motorcycles." actions={<PeriodPicker value={period} onChange={setPeriod} />} />
      <Grid cols="sm:grid-cols-2 lg:grid-cols-[1.15fr_1fr_1.05fr_1.1fr]">
        <Stat icon={<Wrench />} tone="dark" value={npr(total)} label="Total Repair Expenses" delta={prev && change(total, sum(all.filter((e) => within(e.expense_date, prev)), (e) => e.amount))} />
        <Stat icon={<Settings />} tone="teal" value={touched.length} label="Bikes Reconditioned" />
        <Stat icon={<Layers />} tone="indigo" value={npr(touched.length ? Math.round(total / touched.length) : 0)} label="Avg. Expense per Bike" />
        <Stat icon={<Percent />} tone="mint" value={pct(basis ? (total / basis) * 100 : 0)} label="Avg. Cost of Purchase Price" />
      </Grid>
      <div className="grid items-start gap-3.5 lg:grid-cols-[1.58fr_1fr]">
        <div className="min-w-0 space-y-3.5">
          <Panel icon={<Wrench />} title="Add Repair / Expense" body="px-5 pt-2.5">
            <form onSubmit={(e) => { e.preventDefault(); void submit(); }} className="grid gap-x-5 gap-y-2.5 sm:grid-cols-12">
              <Pick label="Select Bike" required className="sm:col-span-5"><BikeSelect bikes={openBikes} value={cycle} onChange={(b) => setCycle(b.id)} /></Pick>
              <Pick label="Expense Category" required className="sm:col-span-4"><Select icon={<Settings />} className="lg:h-[2.45rem]" value={f.category_id} onChange={(category_id) => setF({ ...f, category_id })} placeholder="Select category" options={cats.filter((c) => c.active).map((c) => ({ value: String(c.id), label: c.name }))} /></Pick>
              <Pick label="Expense Date" required className="sm:col-span-3"><DatePicker className="lg:h-[2.45rem]" value={f.expense_date} onChange={(expense_date) => setF({ ...f, expense_date })} /></Pick>
              <Field label="Description" required className="sm:col-span-6"><Input required placeholder="e.g. Engine oil change and filter" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
              <Field label="Supplier" optional className="sm:col-span-3"><Input placeholder="Workshop / shop" value={f.supplier} onChange={(e) => setF({ ...f, supplier: e.target.value })} /></Field>
              <Field label="Amount (NPR)" required className="sm:col-span-3"><MoneyInput icon={<CircleDollarSign />} value={f.amount} onChange={(amount) => setF({ ...f, amount })} /></Field>
              <Pick label="Branch" required className="sm:col-span-4"><BranchSelect disabled value={String(bike?.branch_id ?? def)} onChange={() => {}} /></Pick>
              <Pick label="Invoice / Receipt" optional className="sm:col-span-8"><ReceiptInput path={f.receipt_path} name={f.receipt_name} branch={bike?.branch_id ?? def} onChange={(receipt_path, receipt_name) => setF({ ...f, receipt_path, receipt_name })} /></Pick>
              <div className="flex justify-between pt-1.5 sm:col-span-12"><Button variant="white" onClick={() => { setF(blankExpense()); setCycle(null); }}><RefreshCw className="size-5" /> Clear</Button><Button type="submit" busy={busy} className="px-9"><Plus className="size-5" /> Add Expense</Button></div>
            </form>
          </Panel>
          <Panel icon={<FileText />} title={more ? 'Repair & Expense Records' : 'Recent Repair & Expense Records'} action={<span className="flex gap-3">{more && <ExportButton sheets={sheet} />}<Button variant="outline" className="bg-card" onClick={() => setMore(!more)}>{more ? 'Show less' : 'View All'} <ArrowRight className="size-5" /></Button></span>} body="px-2 pt-0 pb-2">
            {more && <div className="mb-3 grid gap-3 pt-3 sm:grid-cols-[1fr_14rem]"><SearchBox value={q} onChange={setQ} placeholder="Bike, description or supplier" /><Select aria-label="Category" value={cat} onChange={setCat} options={[{ value: 'all', label: 'All Categories' }, ...cats.map((c) => ({ value: String(c.id), label: c.name }))]} /></div>}
            <Table dense min="48rem" head={<><th>#</th><th className="pl-12!">Bike (Reg. No.)</th><th>Category</th><th>Description</th><th>Amount (NPR)</th><th>Date</th><th>Branch</th><th>Actions</th></>}>
              {p.rows.map((e, i) => { const b = bikeOf(e.cycle_id); const can = isOwner || (e.branch_id === profile.branch_id && b?.status !== 'sold'); return (
                <tr key={e.id}><td className="font-semibold">{p.start + i + 1}</td><td><BikeCell bike={b} paren /></td><td><Chip tone={e.category_id % 2 ? 'mint' : 'blue'}>{catName(e.category_id)}</Chip></td><td className="min-w-24 whitespace-normal!">{e.description}{more && e.supplier && <span className="block text-[0.85rem] text-slate">{e.supplier}</span>}</td><td className="pr-2! text-right font-bold">{num(e.amount)}</td><td className="whitespace-nowrap">{date(e.expense_date)}</td><td><BranchChip id={e.branch_id} /></td>
                  <td className="whitespace-nowrap">{e.receipt_path && <button type="button" aria-label="Open receipt" className="p-1" onClick={() => openFile(e.receipt_path!)}><FileText className="size-5" /></button>}{can && <><button type="button" aria-label="Edit expense" className="p-1" onClick={() => setEditing(e)}><Pencil className="size-5" /></button><button type="button" aria-label="Remove expense" className="ml-1.5 p-1 text-danger" onClick={() => remove('bike_expenses', e.id, 'expense')}><Trash2 className="size-5" /></button></>}</td></tr>
              ); })}
              {!list.length && <Empty span={8}>No repair expenses in this period.</Empty>}
            </Table>
            {more && <Pager p={p} noun="records" />}
          </Panel>
        </div>
        <div className="min-w-0 space-y-3.5">
          <Panel icon={<Layers />} title="Expense by Category" body="flex items-center gap-4 px-4 py-5 max-sm:flex-col">
            <Donut className="w-[12.2rem]" thick="62%" data={slices} center={<><b className="text-[1.14rem]">NPR</b><b className="text-[1.3rem]">{num(total)}</b><span className="text-[0.92rem]">Total Expenses</span></>} />
            <ul className="w-full min-w-0 flex-1 space-y-3.5 text-[0.84rem]">{slices.map((s) => <li key={s.name} className="flex items-center gap-2"><Dot square color={s.color} /><span className="min-w-0 flex-1 truncate">{s.name}</span><span>{pct((s.value / total) * 100)}</span><span className="min-w-[5.2rem] text-right whitespace-nowrap">{npr(s.value)}</span></li>)}{!slices.length && <li className="text-slate">No expenses in this period.</li>}</ul>
          </Panel>
          <Panel icon={<ChartNoAxesColumnIncreasing />} title="Monthly Repair Expense Trend" body="h-[17.6rem] flex-none px-5 pt-3"><MonthBars data={trend} name="Repairs" /></Panel>
        </div>
      </div>
      {editing && bikeOf(editing.cycle_id) && <ExpenseDialog bike={bikeOf(editing.cycle_id)!} expense={editing} onClose={() => setEditing(null)} />}
    </>
  );
}
