import { useState } from 'react';
import { toast } from 'sonner';
import { Building2, ChartNoAxesColumnIncreasing, CircleDollarSign, Coins, FileText, HandCoins, Hourglass, Layers, MoreHorizontal, Pencil, Plus, RefreshCw, Trash2, User, Wallet } from 'lucide-react';
import { Button, Dialog, Input, Menu, MenuItem, Select } from '@/components/ui';
import { asMoney, BranchChip, BranchSelect, Chip, DatePicker, Empty, ExportButton, Field, Grid, matches, MoneyInput, PageHead, Pager, Panel, PayChip, PeriodPicker, Pick, ReceiptInput, SearchBox, Stat, Table, useDefaultBranch, usePaged } from '@/components/shared';
import { Donut, Dot, MonthBars, SERIES } from '@/components/charts';
import { options, PaymentDialog, useVoid } from '@/components/records';
import { change, live, METHODS, useAction, useApp, useBranches, useGeneralExpenses, useRows } from '@/lib/data';
import { openFile } from '@/lib/files';
import { lastMonths, previous, usePeriod, within } from '@/lib/period';
import { date, monthName, npr, num, pct, sum, today } from '@/lib/format';

type Row = ReturnType<typeof useGeneralExpenses>[number];
const blank = (branch: string) => ({ branch_id: branch, category_id: '', amount: '', paid: '', method: 'Cash', expense_date: today(), description: '', payee: '', receipt_path: '', receipt_name: '' });
type Form = ReturnType<typeof blank>;

const Fields = ({ f, set, editing }: { f: Form; set: (p: Partial<Form>) => void; editing?: boolean }) => {
  const cats = [...useRows('general_expense_categories')].sort((a, b) => a.sort - b.sort);
  return (
    <>
      <Pick label="Expense Category" required className="sm:col-span-4"><Select icon={<Layers />} value={f.category_id} onChange={(category_id) => set({ category_id })} placeholder="Select category" options={cats.filter((c) => c.active).map((c) => ({ value: String(c.id), label: c.name }))} /></Pick>
      <Pick label="Expense Date" required className="sm:col-span-4"><DatePicker value={f.expense_date} onChange={(expense_date) => set({ expense_date })} /></Pick>
      <Pick label="Branch" required className="sm:col-span-4"><BranchSelect disabled={editing} value={f.branch_id} onChange={(branch_id) => set({ branch_id, receipt_path: '', receipt_name: '' })} /></Pick>
      <Field label="Description" required className="sm:col-span-8"><Input required placeholder="e.g. Shop rent for December" value={f.description} onChange={(e) => set({ description: e.target.value })} /></Field>
      <Field label="Amount (NPR)" required className="sm:col-span-4"><MoneyInput icon={<CircleDollarSign />} value={f.amount} onChange={(amount) => set({ amount })} /></Field>
      <Field label="Paid To" optional className={editing ? 'sm:col-span-12' : 'sm:col-span-4'}><Input icon={<User />} placeholder="Person or company" value={f.payee} onChange={(e) => set({ payee: e.target.value })} /></Field>
      {!editing && <><Pick label="Payment Method" required className="sm:col-span-4"><Select value={f.method} onChange={(method) => set({ method })} options={options(METHODS)} /></Pick><Field label="Paid Now (NPR)" className="sm:col-span-4"><MoneyInput placeholder="Blank = paid in full" value={f.paid} onChange={(paid) => set({ paid })} /></Field></>}
      <Pick label="Invoice / Receipt" optional className="sm:col-span-12"><ReceiptInput path={f.receipt_path} name={f.receipt_name} branch={f.branch_id} onChange={(receipt_path, receipt_name) => set({ receipt_path, receipt_name })} /></Pick>
    </>
  );
};

export default function GeneralExpenses() {
  const { names } = useApp();
  const { name } = useBranches();
  const def = useDefaultBranch();
  const [period, setPeriod] = usePeriod();
  const all = useGeneralExpenses();
  const payments = live(useRows('general_expense_payments'));
  const [f, setF] = useState(() => blank(def));
  const [edit, setEdit] = useState<{ id: number; f: Form } | null>(null);
  const [pay, setPay] = useState<Row | null>(null);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('all');
  const [act, busy] = useAction();
  const remove = useVoid();
  const paid = (e: Row) => sum(payments.filter((p) => p.expense_id === e.id), (p) => p.amount);
  const methods = (e: Row) => [...new Set(payments.filter((p) => p.expense_id === e.id).map((p) => p.method))].join(', ') || '—';
  const rows = all.filter((e) => within(e.expense_date, period));
  const prev = previous(period);
  const old = prev && all.filter((e) => within(e.expense_date, prev));
  const op = (r: Row[]) => sum(r.filter((e) => !e.withdrawal), (e) => e.amount);
  const wd = (r: Row[]) => sum(r.filter((e) => e.withdrawal), (e) => e.amount);
  const cats = [...new Set(all.map((e) => e.category))].sort();
  const slices = cats.map((c) => ({ name: c, value: sum(rows.filter((e) => e.category === c && !e.withdrawal), (e) => e.amount) })).filter((s) => s.value).sort((a, b) => b.value - a.value).map((s, i) => ({ ...s, color: SERIES[i % SERIES.length] }));
  const trend = lastMonths(6).map((m) => ({ label: monthName(m), full: `${monthName(m)} ${m.slice(0, 4)}`, value: op(all.filter((e) => e.expense_date.startsWith(m))) }));
  const list = rows.filter((e) => (cat === 'all' || (cat === 'operating' ? !e.withdrawal : e.category === cat)) && matches(q, e.description, e.payee, e.voucher_no, e.category)).sort((a, b) => b.expense_date.localeCompare(a.expense_date) || b.id - a.id);
  const p = usePaged(list, 8);
  const submit = async () => {
    if (!f.category_id) return void toast.error('Choose an expense category.');
    if (await act('ml_save_general_expense', f, 'Expense recorded')) setF(blank(f.branch_id));
  };
  const sheet = () => [{ title: 'General Expenses', sub: `${date(period.from)} to ${date(period.to)} - operating ${npr(op(list))}, owner withdrawals ${npr(wd(list))}`, rows: list, columns: [{ head: 'Voucher', get: (e: Row) => e.voucher_no }, { head: 'Date', get: (e: Row) => e.expense_date, kind: 'date' as const }, { head: 'Branch', get: (e: Row) => name(e.branch_id) }, { head: 'Type', get: (e: Row) => (e.withdrawal ? 'Owner withdrawal' : 'Operating') }, { head: 'Category', get: (e: Row) => e.category }, { head: 'Description', get: (e: Row) => e.description }, { head: 'Paid To', get: (e: Row) => e.payee }, { head: 'Amount', get: (e: Row) => e.amount, kind: 'money' as const }, { head: 'Paid', get: paid, kind: 'money' as const }], totals: ['Total', null, null, null, null, null, null, sum(list, (e) => e.amount), sum(list, paid)] }];
  return (
    <>
      <PageHead crumbs={[['General Expenses']]} title="General Expenses & Owner Withdrawals" sub="Record shop running costs and owner withdrawals that do not belong to a single motorcycle." actions={<><PeriodPicker value={period} onChange={setPeriod} /><ExportButton sheets={sheet} /></>} />
      <Grid cols="sm:grid-cols-2 lg:grid-cols-4">
        <Stat icon={<Building2 />} tone="dark" value={npr(op(rows))} label="Operating Expenses" delta={old && change(op(rows), op(old))} />
        <Stat icon={<HandCoins />} tone="amber" value={npr(wd(rows))} label="Owner Withdrawals" />
        <Stat icon={<Coins />} tone="teal" value={npr(op(rows) + wd(rows))} label="Total Money Out" />
        <Stat icon={<Hourglass />} tone="indigo" value={npr(sum(all, (e) => e.amount - paid(e)))} label="Unpaid Bills (All Time)" />
      </Grid>
      <div className="mb-4 grid items-start gap-3.5 lg:grid-cols-[1.58fr_1fr]">
        <Panel icon={<Coins />} title="Add Expense or Withdrawal" body="px-5 pt-2.5">
          <form onSubmit={(e) => { e.preventDefault(); void submit(); }} className="grid gap-x-5 gap-y-2.5 sm:grid-cols-12">
            <Fields f={f} set={(x) => setF({ ...f, ...x })} />
            <div className="flex justify-between pt-1.5 sm:col-span-12"><Button variant="white" onClick={() => setF(blank(def))}><RefreshCw className="size-5" /> Clear</Button><Button type="submit" busy={busy} className="px-9"><Plus className="size-5" /> Add Expense</Button></div>
          </form>
        </Panel>
        <div className="min-w-0 space-y-3.5">
          <Panel icon={<Layers />} title="Operating Expense by Category" body="flex items-center gap-4 px-4 py-4 max-sm:flex-col">
            <Donut className="w-[10.4rem]" data={slices} center={<><b>NPR</b><b className="text-[1.2rem]">{num(op(rows))}</b><span className="text-[0.88rem]">Operating</span></>} />
            <ul className="w-full min-w-0 flex-1 space-y-2 text-[0.92rem]">{slices.slice(0, 7).map((s) => <li key={s.name} className="flex items-center gap-2"><Dot square color={s.color!} /><span className="min-w-0 flex-1 truncate">{s.name}</span><span>{pct((s.value / op(rows)) * 100)}</span><span className="min-w-21 text-right">{npr(s.value)}</span></li>)}{!slices.length && <li className="text-slate">No expenses in this period.</li>}</ul>
          </Panel>
          <Panel icon={<ChartNoAxesColumnIncreasing />} title="Monthly Operating Expense" body="h-[13rem] flex-none px-5 pt-2"><MonthBars data={trend} name="Operating expenses" /></Panel>
        </div>
      </div>
      <Panel icon={<FileText />} title="Expense Records" action={<div className="flex flex-wrap gap-3 max-sm:w-full"><SearchBox value={q} onChange={setQ} placeholder="Description, payee or voucher" className="w-72 max-sm:w-full" /><Select aria-label="Category" className="w-52 bg-card max-sm:w-full" value={cat} onChange={(v) => { setCat(v); p.setPage(1); }} options={[{ value: 'all', label: 'All Categories' }, { value: 'operating', label: 'Operating only' }, ...cats.map((c) => ({ value: c, label: c }))]} /></div>}>
        <Table min="72rem" head={<><th>#</th><th>Voucher</th><th>Date</th><th>Category</th><th>Description</th><th>Paid To</th><th>Branch</th><th className="text-right!">Amount (NPR)</th><th>Method</th><th>Payment</th><th>Recorded By</th><th /></>}>
          {p.rows.map((e, i) => (
            <tr key={e.id}><td className="font-semibold">{p.start + i + 1}</td><td className="whitespace-nowrap">{e.voucher_no}</td><td className="whitespace-nowrap">{date(e.expense_date)}</td><td><Chip tone={e.withdrawal ? 'amber' : e.category_id % 2 ? 'mint' : 'blue'}>{e.category}</Chip></td><td className="min-w-48 whitespace-normal!">{e.description}</td><td>{e.payee || '—'}</td><td><BranchChip id={e.branch_id} /></td><td className="text-right font-bold">{num(e.amount)}</td><td>{methods(e)}</td><td><PayChip paid={paid(e)} total={e.amount} /></td><td>{names[e.created_by]}</td>
              <td><span className="flex justify-end">{e.receipt_path && <button type="button" aria-label="Open receipt" className="p-1" onClick={() => openFile(e.receipt_path!)}><FileText className="size-5" /></button>}<Menu trigger={<button type="button" aria-label={`Actions for ${e.voucher_no}`} className="p-1"><MoreHorizontal className="size-5" /></button>}>{paid(e) < e.amount && <MenuItem onSelect={() => setPay(e)}><Wallet /> Add payment</MenuItem>}<MenuItem onSelect={() => setEdit({ id: e.id, f: { ...blank(String(e.branch_id)), category_id: String(e.category_id), amount: asMoney(e.amount), expense_date: e.expense_date, description: e.description, payee: e.payee || '', receipt_path: e.receipt_path || '', receipt_name: 'Receipt' } })}><Pencil /> Edit</MenuItem><MenuItem danger onSelect={() => remove('general_expenses', e.id, 'expense')}><Trash2 /> Remove</MenuItem></Menu></span></td></tr>
          ))}
          {!list.length && <Empty span={12}>No expenses in this period.</Empty>}
        </Table>
        <Pager p={p} noun="expenses" />
      </Panel>
      {pay && <PaymentDialog title={`Pay ${pay.voucher_no}`} left={pay.amount - paid(pay)} fn="ml_add_general_payment" target={{ expense_id: pay.id }} onClose={() => setPay(null)} />}
      {edit && <Dialog open wide onClose={() => setEdit(null)} title="Edit expense"><form onSubmit={async (e) => { e.preventDefault(); if (await act('ml_save_general_expense', { ...edit.f, id: edit.id }, 'Expense updated')) setEdit(null); }}><div className="grid gap-4 sm:grid-cols-12"><Fields editing f={edit.f} set={(x) => setEdit({ ...edit, f: { ...edit.f, ...x } })} /></div><div className="mt-5 flex justify-end gap-3"><Button variant="line" onClick={() => setEdit(null)}>Cancel</Button><Button type="submit" busy={busy}>Save changes</Button></div></form></Dialog>}
    </>
  );
}
