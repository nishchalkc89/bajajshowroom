import { forwardRef, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Archive, ArchiveRestore, ArrowLeftRight, CircleCheck, ClipboardCheck, Eye, MoreVertical, PackageCheck, Pencil, Printer, ReceiptText, ScrollText, Tag, Warehouse, Wrench } from 'lucide-react';
import { Button, Dialog, Input, Menu, MenuItem, Select, Textarea } from './ui';
import { asMoney, blankEmi, DatePicker, EmiFields, Field, Logo, MoneyInput, NextDue, Pick, ReceiptInput, useAsk, type EmiForm } from './shared';
import { cn } from '@/lib/utils';
import { emiPlan, type Plan } from '@/lib/dues';
import { toast } from 'sonner';
import { bikeName, live, METHODS, useAction, useApp, useBranches, useRows, type Bike, type BikeExpense, type Branch, type Payment } from '@/lib/data';
import { date, npr, num, parseMoney, sum, today } from '@/lib/format';
import { printNode } from '@/lib/export';

export const BRANDS = ['Bajaj', 'Honda', 'Yamaha', 'TVS', 'Hero', 'Suzuki', 'KTM', 'Royal Enfield', 'Kawasaki', 'Benelli', 'CFMoto', 'Aprilia', 'Vespa', 'Mahindra', 'Husqvarna', 'Crossfire', 'Other'];
export const COLOURS = ['Black', 'Blue', 'Red', 'White', 'Grey', 'Silver', 'Green', 'Yellow', 'Orange', 'Brown', 'Blue & Black', 'Red & Black', 'White & Black', 'Grey & Black'];
export const CONDITIONS = [['good', 'Good'], ['average', 'Average'], ['major_repair', 'Needs Major Repair']] as const;
export const DOC_KINDS = [['bluebook', 'Bluebook (Ownership)'], ['seller_id', 'Seller ID (Citizenship)'], ['agreement', 'Agreement / Receipt'], ['other', 'Other']] as const;
export const options = (a: readonly string[]) => a.map((v) => ({ value: v, label: v }));

// ---------------------------------------------------------------- printable papers
export type InvoiceData = { no: string; branch?: Branch; buyer: string; contact: string; address?: string | null; date: string; bike?: Pick<Bike, 'brand' | 'model' | 'registration_no' | 'engine_no' | 'chassis_no'>; price: number; discount: number; received: number; method?: string; due?: string | null; emi?: Plan | null };
const Lines = ({ rows }: { rows: [string, ReactNode][] }) => <dl className="space-y-1 text-[0.94rem]">{rows.map(([k, v]) => <div key={k} className="flex"><dt className="w-21 shrink-0">{k}</dt><span className="w-4 shrink-0">:</span><dd className="min-w-0 break-words text-navy">{v || '—'}</dd></div>)}</dl>;
const Band = ({ label, value, tone }: { label: string; value: string; tone: string }) => <div className={`mt-1.5 flex justify-between gap-3 rounded-md px-5 py-2.5 text-[1.04rem] font-bold ${tone}`}><span>{label}</span><span>{value}</span></div>;
const PaperHead = ({ kind, no, branch }: { kind: string; no: string; branch?: Branch }) => {
  const [s] = useRows('app_settings');
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <Logo dark className="text-[0.88rem]" />
        <div className="text-right"><p className="text-[1.2rem] font-bold uppercase">{kind}</p><p className="text-[0.94rem] text-navy">{no}</p>{s?.pan_no && <p className="text-[0.86rem] text-navy">PAN {s.pan_no}</p>}</div>
      </div>
      <div className="mt-3 border-b border-line pb-2.5 text-[0.95rem]">
        <b className="font-bold">{s?.business_name !== 'MotoLedger' && s?.business_name ? `${s.business_name} · ` : ''}{branch ? `${branch.name} Branch` : '—'}</b>
        <p className="text-navy">{[branch?.address, branch?.phone].filter(Boolean).join('  |  ')}</p>
      </div>
    </>
  );
};
export const Invoice = forwardRef<HTMLDivElement, { d: InvoiceData; children?: ReactNode }>(({ d, children }, ref) => {
  const [s] = useRows('app_settings');
  const total = d.price - d.discount;
  return (
    <div ref={ref} className="rounded-lg bg-[#fbfdff] p-5 text-ink max-sm:p-3">
      <PaperHead kind="Invoice" no={d.no} branch={d.branch} />
      <div className="py-2.5"><Lines rows={[['Buyer', d.buyer], ['Contact', d.contact], ...(d.address ? [['Address', d.address] as [string, string]] : []), ['Date', date(d.date)]]} /></div>
      <div className="flex rounded-md bg-[#dbe8f4] px-3 py-2 text-[0.94rem] font-bold"><span className="w-10">#</span><span className="flex-1">Particulars</span><span>Amount (NPR)</span></div>
      <div className="flex items-center border-b border-line px-3 py-2.5">
        <span className="w-10">1</span>
        <span className="flex-1 text-[0.96rem] leading-snug">{d.bike ? <>{bikeName(d.bike)}<span className="block text-[0.92rem] text-navy">Reg. No: {d.bike.registration_no}</span>{d.bike.chassis_no && <span className="block text-[0.82rem] text-slate">Chassis {d.bike.chassis_no}{d.bike.engine_no && ` · Engine ${d.bike.engine_no}`}</span>}</> : <span className="text-slate">Select a bike</span>}</span>
        <span>{num(d.price)}</span>
      </div>
      {d.discount > 0 && <div className="flex justify-between border-b border-line px-3 py-2 text-[0.95rem]"><span className="pl-10">Discount</span><span>- {num(d.discount)}</span></div>}
      <div className="pt-1.5"><Band label="Total Amount" value={npr(total)} tone="bg-[#dcebfb]" /><Band label="Amount Received" value={npr(d.received)} tone="bg-[#d3f8e6]" />{total - d.received > 0 && <Band label="Balance Due" value={npr(total - d.received)} tone="bg-[#fff0d6]" />}</div>
      {(d.method || (total - d.received > 0 && d.due)) && <div className="flex flex-wrap justify-between gap-x-4 px-1 pt-2 text-[0.9rem] text-navy">{d.method && <span>Paid by: <b>{d.method}</b></span>}{total - d.received > 0 && d.due && <span>Next payment date: <b>{date(d.due)}</b></span>}</div>}
      {d.emi && total - d.received > 0 && <div className="mt-2 rounded-md border border-line px-3 py-2 text-[0.88rem]"><b>Installments (EMI):</b> {d.emi.rows.map((r) => `${date(r.date)} – ${num(r.amount)}`).join(' · ')}</div>}
      {s?.invoice_note && <p className="pt-3 text-center text-[0.86rem] text-slate">{s.invoice_note}</p>}
      {children}
    </div>
  );
});

export const useInvoice = (saleId: number | null | undefined): InvoiceData | null => {
  const sale = useRows('sales').find((s) => s.id === saleId);
  const bike = useRows('bike_overview').find((b) => b.id === sale?.cycle_id);
  const buyer = useRows('people').find((p) => p.id === sale?.buyer_id);
  const paid = sum(live(useRows('sale_payments')).filter((p) => p.sale_id === saleId), (p) => p.amount);
  const branch = useRows('branches').find((b) => b.id === sale?.branch_id);
  return sale ? { no: sale.invoice_no, branch, buyer: buyer?.name || '', contact: buyer?.phone || '', address: buyer?.address, date: sale.sale_date, bike, price: sale.price, discount: sale.discount, received: paid, method: sale.payment_method, due: sale.due_date, emi: emiPlan(sale, paid) } : null;
};
const PaperDialog = ({ title, onClose, children, paper }: { title: string; onClose: () => void; children: ReactNode; paper: React.RefObject<HTMLDivElement | null> }) => (
  <Dialog open onClose={onClose} title={title}>
    {children}
    <div className="mt-4 flex justify-end gap-3"><Button variant="line" onClick={onClose}>Close</Button><Button onClick={() => printNode(paper.current)}><Printer className="size-5" /> Print / PDF</Button></div>
  </Dialog>
);
export function InvoiceDialog({ saleId, onClose }: { saleId: number; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const d = useInvoice(saleId);
  return d && <PaperDialog title="Sales Invoice" onClose={onClose} paper={ref}><Invoice ref={ref} d={d} /></PaperDialog>;
}
export function VoucherDialog({ bike, onClose }: { bike: Bike; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const seller = useRows('people').find((p) => p.id === bike.seller_id);
  const branch = useRows('branches').find((b) => b.id === bike.purchase_branch_id);
  const pays = live(useRows('purchase_payments')).filter((p) => p.purchase_id === bike.purchase_id);
  const paid = sum(pays, (p) => p.amount);
  return (
    <PaperDialog title="Purchase Voucher" onClose={onClose} paper={ref}>
      <div ref={ref} className="rounded-lg bg-[#fbfdff] p-5 text-ink max-sm:p-3">
        <PaperHead kind="Purchase Voucher" no={bike.voucher_no || ''} branch={branch} />
        <div className="grid gap-x-6 py-3 sm:grid-cols-2"><Lines rows={[['Seller', seller?.name], ['Contact', seller?.phone], ['Address', seller?.address], ['Citizenship', seller?.citizenship_no], ['Date', date(bike.purchase_date)]]} /><Lines rows={[['Bike', bikeName(bike)], ['Reg. No', bike.registration_no], ['Chassis', bike.chassis_no], ['Engine', bike.engine_no], ['Stock ID', bike.stock_id]]} /></div>
        <div className="flex rounded-md bg-[#dbe8f4] px-3 py-2 text-[0.94rem] font-bold"><span className="flex-1">Payments to seller</span><span>Amount (NPR)</span></div>
        {pays.map((p) => <div key={p.id} className="flex justify-between border-b border-line px-3 py-2 text-[0.94rem]"><span>{date(p.paid_on)} · {p.method}{p.note && ` · ${p.note}`}</span><span>{num(p.amount)}</span></div>)}
        {!pays.length && <p className="px-3 py-2 text-slate">No payment made yet</p>}
        <Band label="Purchase Price" value={npr(bike.purchase_price)} tone="bg-[#dcebfb]" /><Band label="Paid" value={npr(paid)} tone="bg-[#d3f8e6]" /><Band label="Remaining" value={npr(bike.purchase_price - paid)} tone="bg-[#fff0d6]" />
        {bike.purchase_price - paid > 0 && bike.purchase_due_date && <p className="px-1 pt-2 text-right text-[0.9rem] text-navy">Next payment date: <b>{date(bike.purchase_due_date)}</b></p>}
        <div className="mt-14 flex justify-between text-[0.9rem]">{['Seller signature', 'Authorised signature'].map((t) => <span key={t} className="w-44 border-t border-ink pt-1 text-center">{t}</span>)}</div>
      </div>
    </PaperDialog>
  );
}

// ---------------------------------------------------------------- forms in dialogs
const Actions = ({ onClose, busy, label }: { onClose: () => void; busy: boolean; label: string }) => <div className="mt-5 flex justify-end gap-3"><Button variant="line" onClick={onClose}>Cancel</Button><Button type="submit" busy={busy}>{label}</Button></div>;

export type ExpenseForm = { category_id: string; amount: string; description: string; supplier: string; expense_date: string; receipt_path: string; receipt_name: string };
export const blankExpense = (): ExpenseForm => ({ category_id: '', amount: '', description: '', supplier: '', expense_date: today(), receipt_path: '', receipt_name: '' });
export const ExpenseFields = ({ f, set, branch }: { f: ExpenseForm; set: (p: Partial<ExpenseForm>) => void; branch: string | number }) => {
  const cats = useRows('expense_categories');
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Pick label="Expense Category" required><Select value={f.category_id} onChange={(v) => set({ category_id: v })} placeholder="Select category" options={cats.filter((c) => c.active).sort((a, b) => a.sort - b.sort).map((c) => ({ value: String(c.id), label: c.name }))} /></Pick>
      <Pick label="Expense Date" required><DatePicker value={f.expense_date} onChange={(v) => set({ expense_date: v })} /></Pick>
      <Field label="Description" required className="sm:col-span-2"><Input required value={f.description} onChange={(e) => set({ description: e.target.value })} placeholder="e.g. Engine oil change and general service" /></Field>
      <Field label="Amount (NPR)" required><MoneyInput value={f.amount} onChange={(v) => set({ amount: v })} /></Field>
      <Field label="Supplier" optional><Input value={f.supplier} onChange={(e) => set({ supplier: e.target.value })} placeholder="Workshop or shop name" /></Field>
      <Pick label="Invoice / Receipt" optional className="sm:col-span-2"><ReceiptInput path={f.receipt_path} name={f.receipt_name} branch={branch} onChange={(receipt_path, receipt_name) => set({ receipt_path, receipt_name })} /></Pick>
    </div>
  );
};
export function ExpenseDialog({ bike, expense, onClose }: { bike: Bike; expense?: BikeExpense; onClose: () => void }) {
  const [f, setF] = useState<ExpenseForm>(expense ? { category_id: String(expense.category_id), amount: asMoney(expense.amount), description: expense.description, supplier: expense.supplier || '', expense_date: expense.expense_date, receipt_path: expense.receipt_path || '', receipt_name: 'Receipt' } : blankExpense());
  const [act, busy] = useAction();
  return (
    <Dialog open onClose={onClose} title={expense ? 'Edit expense' : 'Add repair expense'} sub={`${bikeName(bike)} · ${bike.registration_no}`}>
      <form onSubmit={async (e) => { e.preventDefault(); if (await act('ml_save_bike_expense', { ...f, id: expense?.id, cycle_id: bike.id }, 'Expense saved')) onClose(); }}>
        <ExpenseFields f={f} set={(p) => setF({ ...f, ...p })} branch={expense?.branch_id ?? bike.branch_id} />
        <Actions onClose={onClose} busy={busy} label="Save expense" />
      </form>
    </Dialog>
  );
}

export function PaymentDialog({ title, left, fn, target, due, emi, amount, onClose }: { title: string; left: number; fn: 'ml_add_purchase_payment' | 'ml_add_sale_payment' | 'ml_add_general_payment'; target: Record<string, number>; due?: string | null; emi?: boolean; amount?: number; onClose: () => void }) {
  const [f, setF] = useState({ amount: asMoney(amount ?? left), method: 'Cash', paid_on: today(), note: '', due_date: due ?? '' });
  const still = fn !== 'ml_add_general_payment' && !emi ? left - parseMoney(f.amount) : 0;
  const [act, busy] = useAction();
  return (
    <Dialog open onClose={onClose} title={title} sub={`Outstanding: ${npr(left)}${due ? ` · next payment date ${date(due)}` : ''}`}>
      <form onSubmit={async (e) => { e.preventDefault(); if (still > 0 && !f.due_date) return void toast.error(`Choose when the remaining ${npr(still)} will be paid.`); if (await act(fn, { ...f, due_date: still > 0 ? f.due_date : '', ...target }, 'Payment recorded')) onClose(); }}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Amount (NPR)" required><MoneyInput value={f.amount} onChange={(amount) => setF({ ...f, amount })} /></Field>
          <Pick label="Payment Method" required><Select value={f.method} onChange={(method) => setF({ ...f, method })} options={options(METHODS)} /></Pick>
          <Pick label="Payment Date" required><DatePicker value={f.paid_on} onChange={(paid_on) => setF({ ...f, paid_on })} /></Pick>
          <Field label="Note" optional><Input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
          {emi && left - parseMoney(f.amount) > 0 && <p className="rounded-lg bg-[#eef7ff] px-3 py-2 text-[0.93rem] text-ocean-2 sm:col-span-2">This sale is on EMI: the next installment date follows the plan. {npr(left - parseMoney(f.amount))} will be left.</p>}
          <NextDue className="sm:col-span-2" left={still} from={f.paid_on} who={fn === 'ml_add_sale_payment' ? 'received' : 'paid'} value={f.due_date} onChange={(due_date) => setF({ ...f, due_date })} />
        </div>
        <Actions onClose={onClose} busy={busy} label="Record payment" />
      </form>
    </Dialog>
  );
}

/** The installments of an EMI plan: date, amount, what was paid and what is still open. */
export const Schedule = ({ plan, compact }: { plan: Plan; compact?: boolean }) => (
  <div>
    <p className="mb-1.5 text-[0.93rem] text-navy"><b>EMI:</b> {plan.count} {plan.every === 'week' ? 'weekly' : 'monthly'} installments of {npr(plan.each)} · <b>{plan.paidCount} paid, {plan.left} left</b> · cleared on {date(plan.last)}</p>
    <div className={cn('thin-scroll overflow-x-auto', compact && 'max-h-64 overflow-y-auto')}>
      <table className="w-full min-w-[26rem] text-[0.92rem]">
        <thead><tr className="bg-[#dbe8f4] text-left [&>th]:px-2.5 [&>th]:py-1.5"><th>#</th><th>Due date</th><th className="text-right">Amount</th><th className="text-right">Paid</th><th className="text-right">Left</th><th>Status</th></tr></thead>
        <tbody>{plan.rows.map((r) => (
          <tr key={r.no} className={cn('border-b border-line [&>td]:px-2.5 [&>td]:py-1.5', r === plan.next && 'bg-[#fff7e8]')}>
            <td>{r.no}</td><td className="whitespace-nowrap">{date(r.date)}</td><td className="text-right">{num(r.amount)}</td><td className="text-right">{num(r.paid)}</td><td className="text-right font-semibold">{num(r.amount - r.paid)}</td>
            <td><span className={cn('rounded px-2 py-0.5 text-[0.82rem] font-bold', r.status === 'paid' ? 'bg-[#d3f8e6] text-[#0b5238]' : r.status === 'late' ? 'bg-[#fde2e2] text-danger' : r.status === 'part' ? 'bg-[#fff0d6] text-[#8a5200]' : 'bg-[#e6eef7] text-navy')}>{r.status === 'paid' ? 'Paid' : r.status === 'late' ? 'Overdue' : r.status === 'part' ? 'Part paid' : 'Upcoming'}</span></td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  </div>
);

/** A sale's payment plan: one date for the balance, or installments (EMI). */
export function PlanDialog({ bike, left, onClose }: { bike: Bike; left: number; onClose: () => void }) {
  const has = Boolean(bike.emi_count);
  const [mode, setMode] = useState<'emi' | 'one'>(has ? 'emi' : 'one');
  const [emi, setEmi] = useState<EmiForm>(blankEmi());
  const [due, setDue] = useState(has ? '' : bike.sale_due_date ?? '');
  const [act, busy] = useAction();
  const save = async () => {
    if (mode === 'emi') {
      if (!emi.start) return void toast.error('Choose the first installment date.');
      if (await act('ml_set_emi', { sale_id: bike.sale_id, ...emi }, 'EMI plan saved')) onClose();
    } else {
      if (!due) return void toast.error('Choose the next payment date.');
      if (await act(has ? 'ml_set_emi' : 'ml_set_due_date', { sale_id: bike.sale_id, count: null, due_date: due }, 'Next payment date saved')) onClose();
    }
  };
  return (
    <Dialog open onClose={onClose} title={`Payment plan · ${bike.invoice_no}`} sub={`Still due: ${npr(left)}${has ? ` · now ${bike.emi_count} ${bike.emi_every === 'week' ? 'weekly' : 'monthly'} installments` : bike.sale_due_date ? ` · next payment ${date(bike.sale_due_date)}` : ''}`}>
      <form onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <div className="mb-3 flex gap-2">{([['one', 'One date for the balance'], ['emi', 'Installments (EMI)']] as const).map(([k, t]) => <button key={k} type="button" aria-pressed={mode === k} onClick={() => setMode(k)} className={cn('flex-1 rounded-lg border px-3 py-2 text-[0.95rem] font-semibold', mode === k ? 'border-[#12905f] bg-[#12905f] text-white' : 'border-line bg-white')}>{t}</button>)}</div>
        {mode === 'emi' ? <EmiFields left={left} value={emi} onChange={setEmi} /> : <NextDue left={left} who="received" value={due} onChange={setDue} />}
        {mode === 'emi' && has && <p className="mt-2 text-[0.88rem] text-slate">Saving makes a new plan for the {npr(left)} still due. Payments already received stay as they are.</p>}
        <Actions onClose={onClose} busy={busy} label="Save plan" />
      </form>
    </Dialog>
  );
}

export function DueDateDialog({ title, left, due, target, onClose }: { title: string; left: number; due: string | null | undefined; target: Record<string, number>; onClose: () => void }) {
  const [f, setF] = useState({ due_date: due ?? '', reason: '' });
  const [act, busy] = useAction();
  return (
    <Dialog open onClose={onClose} title={title} sub={`Still due: ${npr(left)}${due ? ` · currently ${date(due)}` : ''}`}>
      <form onSubmit={async (e) => { e.preventDefault(); if (!f.due_date) return void toast.error('Choose the new date.'); if (await act('ml_set_due_date', { ...f, ...target }, 'Next payment date saved')) onClose(); }}>
        <NextDue left={left} value={f.due_date} onChange={(due_date) => setF({ ...f, due_date })} />
        <Field label="Reason" optional className="mt-3"><Input placeholder="e.g. Buyer asked for one more week" value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} /></Field>
        <Actions onClose={onClose} busy={busy} label="Save date" />
      </form>
    </Dialog>
  );
}

export function PriceDialog({ bike, onClose }: { bike: Bike; onClose: () => void }) {
  const [price, setPrice] = useState(asMoney(bike.expected_price));
  const [reason, setReason] = useState('');
  const [act, busy] = useAction();
  const profit = parseMoney(price) - bike.investment;
  return (
    <Dialog open onClose={onClose} title={bike.expected_price ? 'Change selling price' : 'Set selling price'} sub={`${bikeName(bike)} · ${bike.registration_no}`}>
      <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (await act('ml_set_price', { cycle_id: bike.id, price, reason }, 'Selling price updated')) onClose(); }}>
        <div className="grid grid-cols-2 gap-3 text-center"><p className="rounded-lg bg-band p-2.5">Total investment<b className="block text-lg">{npr(bike.investment)}</b></p><p className={`rounded-lg p-2.5 ${profit < 0 ? 'bg-[#ffe3e3]' : 'bg-aqua-pale'}`}>Expected profit<b className="block text-lg">{price ? npr(profit) : '—'}</b></p></div>
        <Field label="Expected Selling Price (NPR)" required><MoneyInput value={price} onChange={setPrice} /></Field>
        <Field label="Reason for the change" required><Input required value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Festival demand, after repair" /></Field>
        <Actions onClose={onClose} busy={busy} label="Save price" />
      </form>
    </Dialog>
  );
}

function InspectDialog({ bike, onClose }: { bike: Bike; onClose: () => void }) {
  const [condition, setCondition] = useState<string>(bike.condition);
  const [note, setNote] = useState(bike.inspection_note || '');
  const [act, busy] = useAction();
  return (
    <Dialog open onClose={onClose} title="Record inspection" sub={`${bikeName(bike)} · ${bike.registration_no}`}>
      <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (await act('ml_inspect_bike', { cycle_id: bike.id, condition, note }, 'Inspection recorded')) onClose(); }}>
        <Pick label="Condition" required><Select value={condition} onChange={setCondition} options={CONDITIONS.map(([value, label]) => ({ value, label }))} /></Pick>
        <Field label="What was found" required><Textarea required value={note} onChange={(e) => setNote(e.target.value)} placeholder="Engine, tyres, brakes, lights, paint, papers…" /></Field>
        <Actions onClose={onClose} busy={busy} label="Save inspection" />
      </form>
    </Dialog>
  );
}

export function EditBikeDialog({ bike, onClose }: { bike: Bike; onClose: () => void }) {
  const [f, setF] = useState({ brand: bike.brand, model: bike.model, registration_no: bike.registration_no, engine_no: bike.engine_no || '', chassis_no: bike.chassis_no || '', year: String(bike.year || ''), color: bike.color || '', cc: String(bike.cc || ''), odometer: String(bike.odometer ?? ''), condition: bike.condition as string, note: bike.note || '' });
  const [act, busy] = useAction();
  const t = (k: keyof typeof f, label: string, required = false) => <Field label={label} required={required}><Input required={required} value={f[k]} inputMode={['year', 'cc', 'odometer'].includes(k) ? 'numeric' : undefined} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></Field>;
  return (
    <Dialog open wide onClose={onClose} title="Edit motorcycle" sub={bike.stock_id}>
      <form onSubmit={async (e) => { e.preventDefault(); if (await act('ml_update_bike', { ...f, cycle_id: bike.id }, 'Motorcycle updated')) onClose(); }}>
        <div className="grid gap-4 sm:grid-cols-3">
          <Pick label="Brand" required><Select value={f.brand} onChange={(brand) => setF({ ...f, brand })} options={options([...new Set([...BRANDS, f.brand])])} /></Pick>
          {t('model', 'Model', true)}{t('registration_no', 'Registration No.', true)}{t('engine_no', 'Engine No.')}{t('chassis_no', 'Chassis No.')}{t('year', 'Year')}
          <Pick label="Color"><Select value={f.color} onChange={(color) => setF({ ...f, color })} placeholder="Select color" options={options([...new Set([...COLOURS, f.color].filter(Boolean))])} /></Pick>
          {t('cc', 'CC')}{t('odometer', 'Odometer (km)')}
          <Pick label="Condition"><Select value={f.condition} onChange={(condition) => setF({ ...f, condition })} options={CONDITIONS.map(([value, label]) => ({ value, label }))} /></Pick>
          <Field label="Note" className="sm:col-span-2"><Input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
        </div>
        <Actions onClose={onClose} busy={busy} label="Save changes" />
      </form>
    </Dialog>
  );
}

function EditPurchaseDialog({ bike, onClose }: { bike: Bike; onClose: () => void }) {
  const [f, setF] = useState({ price: asMoney(bike.purchase_price), purchase_date: bike.purchase_date, method: bike.purchase_method, note: bike.purchase_note || '', reason: '' });
  const [act, busy] = useAction();
  return (
    <Dialog open onClose={onClose} title="Correct purchase record" sub={`${bike.voucher_no} · ${bikeName(bike)}`}>
      <form onSubmit={async (e) => { e.preventDefault(); if (await act('ml_update_purchase', { ...f, purchase_id: bike.purchase_id }, 'Purchase corrected')) onClose(); }}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Purchase Price (NPR)" required><MoneyInput value={f.price} onChange={(price) => setF({ ...f, price })} /></Field>
          <Pick label="Purchase Date" required><DatePicker value={f.purchase_date} onChange={(purchase_date) => setF({ ...f, purchase_date })} /></Pick>
          <Pick label="Payment Method"><Select value={f.method} onChange={(method) => setF({ ...f, method })} options={options(METHODS)} /></Pick>
          <Field label="Note"><Input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
          <Field label="Reason for the change" required className="sm:col-span-2"><Input required value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} /></Field>
        </div>
        <Actions onClose={onClose} busy={busy} label="Save correction" />
      </form>
    </Dialog>
  );
}

/** Everything that can be done to one motorcycle, from any list. */
export function BikeMenu({ bike, trigger }: { bike: Bike; trigger?: ReactNode }) {
  const go = useNavigate();
  const { isOwner, profile } = useApp();
  const { inScope } = useBranches();
  const ask = useAsk();
  const [act] = useAction();
  const [open, setOpen] = useState<'expense' | 'price' | 'inspect' | 'edit' | 'purchase' | 'voucher' | 'invoice' | null>(null);
  const mine = isOwner || bike.branch_id === profile.branch_id;
  const held = mine && bike.status !== 'sold' && !bike.archived_at;
  const boughtHere = inScope(bike.purchase_branch_id) || isOwner;
  const status = (s: string, label: string) => act('ml_set_bike_status', { cycle_id: bike.id, status: s }, `Moved to ${label}`);
  const close = () => setOpen(null);
  return (
    <>
      <Menu trigger={trigger || <button type="button" aria-label={`Actions for ${bikeName(bike)} ${bike.registration_no}`} className="rounded-md p-1.5 hover:bg-band"><MoreVertical className="size-5" /></button>}>
        <MenuItem onSelect={() => go(`/bikes/${bike.id}`)}><Eye /> View details</MenuItem>
        {mine && <MenuItem onSelect={() => setOpen('edit')}><Pencil /> Edit motorcycle</MenuItem>}
        {held && <>
          <MenuItem onSelect={() => setOpen('inspect')}><ClipboardCheck /> Record inspection</MenuItem>
          <MenuItem onSelect={() => setOpen('expense')}><Wrench /> Add expense</MenuItem>
          <MenuItem onSelect={() => setOpen('price')}><Tag /> {bike.expected_price ? 'Change price' : 'Set price'}</MenuItem>
          {bike.status !== 'in_stock' && <MenuItem onSelect={() => status('in_stock', 'In Stock')}><Warehouse /> Move to In Stock</MenuItem>}
          {bike.status !== 'under_repair' && <MenuItem onSelect={() => status('under_repair', 'Under Repair')}><Wrench /> Move to Under Repair</MenuItem>}
          {bike.status !== 'ready_for_sale' && <MenuItem onSelect={() => status('ready_for_sale', 'Ready for Sale')}><CircleCheck /> Mark Ready for Sale</MenuItem>}
          {!bike.open_transfer_id && <MenuItem onSelect={() => go(`/sales?bike=${bike.id}`)}><PackageCheck /> Record sale</MenuItem>}
          <MenuItem onSelect={() => go(bike.open_transfer_id ? `/transfers?id=${bike.open_transfer_id}` : `/transfers?bike=${bike.id}`)}><ArrowLeftRight /> {bike.open_transfer_id ? 'View transfer' : 'Transfer to branch'}</MenuItem>
        </>}
        {boughtHere && bike.voucher_no && <MenuItem onSelect={() => setOpen('voucher')}><ScrollText /> Purchase voucher</MenuItem>}
        {boughtHere && bike.purchase_id && (isOwner || bike.status !== 'sold') && <MenuItem onSelect={() => setOpen('purchase')}><Pencil /> Correct purchase</MenuItem>}
        {bike.sale_id && <MenuItem onSelect={() => setOpen('invoice')}><ReceiptText /> Sales invoice</MenuItem>}
        {isOwner && bike.status !== 'sold' && (bike.archived_at
          ? <MenuItem onSelect={() => act('ml_archive_bike', { cycle_id: bike.id, archive: false }, 'Motorcycle restored')}><ArchiveRestore /> Restore to inventory</MenuItem>
          : <MenuItem danger onSelect={async () => { const reason = await ask({ title: 'Archive this motorcycle?', body: `${bikeName(bike)} (${bike.registration_no}) leaves the inventory. Its records are kept and it can be restored.`, reason: 'Reason', action: 'Archive', danger: true }); if (reason) void act('ml_archive_bike', { cycle_id: bike.id, reason }, 'Motorcycle archived'); }}><Archive /> Archive</MenuItem>)}
      </Menu>
      {open === 'expense' && <ExpenseDialog bike={bike} onClose={close} />}
      {open === 'price' && <PriceDialog bike={bike} onClose={close} />}
      {open === 'inspect' && <InspectDialog bike={bike} onClose={close} />}
      {open === 'edit' && <EditBikeDialog bike={bike} onClose={close} />}
      {open === 'purchase' && <EditPurchaseDialog bike={bike} onClose={close} />}
      {open === 'voucher' && <VoucherDialog bike={bike} onClose={close} />}
      {open === 'invoice' && <InvoiceDialog saleId={bike.sale_id!} onClose={close} />}
    </>
  );
}

/** Remove (void) a financial row after asking why. */
export function useVoid() {
  const ask = useAsk();
  const [act] = useAction();
  return async (kind: 'purchase_payments' | 'sale_payments' | 'bike_expenses' | 'general_expenses' | 'general_expense_payments', id: number, what: string) => {
    const reason = await ask({ title: `Remove this ${what}?`, body: 'It stops counting in every total. The audit log keeps who removed it and why.', reason: 'Reason', action: 'Remove', danger: true });
    if (reason) await act('ml_void', { kind, id, reason }, `${what[0].toUpperCase()}${what.slice(1)} removed`);
  };
}
export type { Payment };
