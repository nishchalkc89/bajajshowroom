import { useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowLeft, ArrowRight, Bike as BikeIcon, Calendar, ChartNoAxesColumnIncreasing, Check, CircleCheck, Coins, Cpu, FileText, Gauge, Hourglass, IdCard, Image as ImageIcon, LoaderCircle, MapPin, Motorbike, Pencil, Phone, Plus, RectangleEllipsis, Save, Tag, Trash2, User, UsersRound, Wallet, Wrench, X } from 'lucide-react';
import { Button, Checkbox, Dialog, Input, Select } from '@/components/ui';
import { BranchSelect, Card, Chip, DatePicker, Field, NextDue, MoneyInput, PageHead, Panel, Pick, Table, useAsk, useDefaultBranch } from '@/components/shared';
import { blankExpense, BRANDS, COLOURS, CONDITIONS, DOC_KINDS, ExpenseFields, options, type ExpenseForm } from '@/components/records';
import { METHODS, useAction, useApp, useBranches, useRows } from '@/lib/data';
import { IMAGES, IMAGES_PDF, openFile, pickFiles, uploadFile, useFileUrl } from '@/lib/files';
import { date, npr, num, parseMoney, sum, today } from '@/lib/format';
import { cn } from '@/lib/utils';

type DocFile = { kind: string; name: string; path: string; mime: string; size: number };
type Pay = { amount: string; paid_on: string; method: string; note: string };
type Form = {
  seller: { name: string; phone: string; address: string; citizenship_no: string };
  bike: { brand: string; model: string; registration_no: string; engine_no: string; chassis_no: string; year: string; color: string; cc: string; odometer: string; condition: string };
  purchase_date: string; branch_id: string; price: string; method: string; note: string;
  initial: Pay; payments: Pay[]; expenses: ExpenseForm[]; documents: DocFile[]; expected_price: string; due_date: string;
};
const blank = (branch: string): Form => ({
  seller: { name: '', phone: '', address: '', citizenship_no: '' },
  bike: { brand: '', model: '', registration_no: '', engine_no: '', chassis_no: '', year: '', color: '', cc: '', odometer: '', condition: 'good' },
  purchase_date: today(), branch_id: branch, price: '', method: 'Cash', note: '',
  initial: { amount: '', paid_on: today(), method: 'Cash', note: '' }, payments: [], expenses: [], documents: [], expected_price: '', due_date: '',
});
const STEPS = ['Bike & Seller Details', 'Purchase & Documents', 'Review & Save'];

const Shot = ({ doc, onRemove, paper }: { doc: DocFile; onRemove: () => void; paper?: boolean }) => {
  const url = useFileUrl(doc.mime.startsWith('image/') ? doc.path : null);
  return (
    <div className={cn('relative rounded-lg', paper && 'border border-white bg-white/70 p-2 shadow-soft')}>
      <button type="button" onClick={() => openFile(doc.path)} aria-label={`Open ${doc.name}`} className="block w-full">
        {url ? <img src={url} alt={doc.name} className="h-24 w-full rounded-lg bg-[#e6e8ea] object-cover" /> : <span className="grid h-24 place-items-center rounded-lg bg-band"><FileText className="size-9 text-ocean-3" /></span>}
        {paper && <span className="mt-1.5 flex items-center gap-1.5 text-[0.86rem]"><FileText className="size-4 shrink-0" /><span className="truncate">{doc.name}</span></span>}
      </button>
      <button type="button" aria-label={`Remove ${doc.name}`} onClick={onRemove} className="absolute -top-2 -right-2 grid size-6 place-items-center rounded-full bg-ocean-3 text-white shadow"><X className="size-4" /></button>
    </div>
  );
};
const AddTile = ({ label, busy, onClick, className }: { label: string; busy: boolean; onClick: () => void; className?: string }) => <button type="button" onClick={onClick} disabled={busy} className={cn('grid h-24 place-content-center justify-items-center gap-2 rounded-lg border border-dashed border-ocean-3/70 bg-band/50 text-[0.95rem] hover:bg-aqua-pale', className)}>{busy ? <LoaderCircle className="size-6 animate-spin" /> : <Plus className="size-6" />}{label}</button>;
const Mini = ({ icon, value, label, tone, badge }: { icon: ReactNode; value: string; label: string; tone: string; badge: string }) => <div className={cn('flex items-center gap-3 rounded-lg px-3 py-2', tone)}><span className={cn('grid size-12 shrink-0 place-items-center rounded-full [&_svg]:size-7 [&_svg]:stroke-[1.7]', badge)}>{icon}</span><span className="min-w-0"><b className="block truncate text-[1.28rem] leading-tight tracking-[-0.02em]">{value}</b><span className="text-[0.93rem] text-navy">{label}</span></span></div>;
const Total = ({ children }: { children: ReactNode }) => <p className="mt-1 flex flex-wrap justify-center gap-x-4 rounded-lg bg-aqua-pale py-1.5 text-[0.98rem] font-bold">{children}</p>;

export default function AddBike() {
  const go = useNavigate();
  const ask = useAsk();
  const { profile } = useApp();
  const { name: branchName } = useBranches();
  const [params, setParams] = useSearchParams();
  const draftId = params.get('draft');
  const draft = useRows('purchase_drafts').find((d) => String(d.id) === draftId);
  const people = useRows('people');
  const cats = useRows('expense_categories');
  const def = useDefaultBranch();
  const [f, setF] = useState<Form>(() => (draft ? { ...blank(def), ...draft.data } : blank(def)));
  const [step, setStep] = useState(0);
  const [up, setUp] = useState('');
  const [act, busy] = useAction();
  const [expense, setExpense] = useState<{ at: number; f: ExpenseForm } | null>(null);
  const [payment, setPayment] = useState<{ at: number; f: Pay } | null>(null);
  const set = (p: Partial<Form>) => setF((x) => ({ ...x, ...p }));
  const seller = (p: Partial<Form['seller']>) => setF((x) => ({ ...x, seller: { ...x.seller, ...p } }));
  const bike = (p: Partial<Form['bike']>) => setF((x) => ({ ...x, bike: { ...x.bike, ...p } }));
  const initial = (p: Partial<Pay>) => setF((x) => ({ ...x, initial: { ...x.initial, ...p } }));

  const price = parseMoney(f.price);
  const pays = [...(parseMoney(f.initial.amount) > 0 ? [{ ...f.initial, at: -1 }] : []), ...f.payments.map((p, at) => ({ ...p, at }))];
  const paid = sum(pays, (p) => parseMoney(p.amount));
  const repair = sum(f.expenses, (e) => parseMoney(e.amount));
  const cost = price + repair;
  const profit = f.expected_price ? parseMoney(f.expected_price) - cost : null;
  const photos = f.documents.filter((d) => d.kind === 'photo');
  const papers = f.documents.filter((d) => d.kind !== 'photo');

  const add = async (kind: string) => {
    const files = await pickFiles(kind === 'photo' ? IMAGES : IMAGES_PDF, kind === 'photo');
    if (!files.length) return;
    setUp(kind);
    const done = (await Promise.all(files.map((x) => uploadFile(x, `${f.branch_id}/bikes`)))).filter((x) => x !== null);
    setF((x) => ({ ...x, documents: [...x.documents, ...done.map((d) => ({ ...d, kind }))] }));
    setUp('');
  };
  const drop = (path: string) => setF((x) => ({ ...x, documents: x.documents.filter((d) => d.path !== path) }));

  const problem = (at: number): string => {
    if (at >= 0) {
      if (!f.seller.name.trim()) return 'Enter the seller’s name.';
      if (f.seller.phone.replace(/\D/g, '').length < 7) return 'Enter a valid mobile number for the seller.';
      if (!f.bike.brand) return 'Select the brand.';
      if (!f.bike.model.trim()) return 'Enter the model.';
      if (!f.bike.registration_no.trim()) return 'Enter the registration number.';
      if (!f.branch_id) return 'Select the branch.';
      if (!price) return 'Enter the purchase price.';
    }
    if (at >= 1) {
      if (f.initial.amount === '') return 'Enter the initial payment. Type 0 if nothing was paid yet.';
      if (paid > price) return 'Payments to the seller are more than the purchase price.';
      if (paid < price && !f.due_date) return `Choose when the remaining ${npr(price - paid)} will be paid to the seller.`;
    }
    return '';
  };
  const next = () => {
    const p = problem(step);
    if (p) return void toast.error(p);
    setStep(step + 1);
    window.scrollTo(0, 0);
  };
  const saveDraft = async () => {
    const r = await act<{ id: number }>('ml_save_draft', { id: draftId, branch_id: f.branch_id, title: [f.bike.brand, f.bike.model, f.bike.registration_no].filter(Boolean).join(' ') || f.seller.name || 'Untitled draft', data: f }, 'Draft saved');
    if (r) setParams({ draft: String(r.id) }, { replace: true });
  };
  const save = async () => {
    const p = problem(1);
    if (p) return void toast.error(p);
    const r = await act<{ cycle_id: number; stock_id: string }>('ml_register_purchase', { ...f, due_date: paid < price ? f.due_date : '', draft_id: draftId, payments: pays });
    if (!r) return;
    toast.success(`Saved as ${r.stock_id}`);
    go(`/bikes/${r.cycle_id}?voucher=1`);
  };
  const cancel = async () => {
    const dirty = JSON.stringify({ ...f, purchase_date: '', initial: 0 }) !== JSON.stringify({ ...(draft ? { ...blank(def), ...draft.data } : blank(f.branch_id)), purchase_date: '', initial: 0 });
    if (!dirty || (await ask({ title: 'Leave without saving?', body: 'What you typed will be lost. Use “Save as Draft” to finish it later.', action: 'Leave', danger: true }))) go('/purchases');
  };
  const known = () => {
    const key = f.seller.phone.replace(/[^\d+]/g, '');
    const m = people.find((p) => p.phone === key && String(p.branch_id) === f.branch_id);
    if (m && !f.seller.name) seller({ name: m.name, address: m.address || '', citizenship_no: m.citizenship_no || '' });
  };
  const catName = (id: string) => cats.find((c) => String(c.id) === id)?.name;

  return (
    <>
      <PageHead crumbs={[['Purchases', '/purchases'], ['Add New Bike']]} title="Add New Bike" note={<span className="text-[0.82em] font-medium">(Purchase Registration)</span>} sub="Record a new bike purchase, seller details and initial information." />
      <Card className="mb-4 flex items-center justify-evenly px-4 py-2">
        {STEPS.map((s, i) => (
          <span key={s} className="contents">
            {i > 0 && <i className="h-px w-10 bg-ocean-3/30 max-md:w-4" />}
            <button type="button" disabled={i > step} onClick={() => setStep(i)} aria-current={i === step ? 'step' : undefined} className="flex items-center gap-4 text-[1.16rem] disabled:cursor-default max-md:gap-2">
              <span className={cn('grid size-[2.5rem] place-items-center rounded-full font-semibold', i <= step ? 'btn-green text-white' : 'border border-ocean-3/40')}>{i < step ? <Check className="size-6" /> : i + 1}</span>
              <span className={cn(i === step ? 'font-bold text-navy' : 'max-md:hidden')}>{s}</span>
            </button>
          </span>
        ))}
      </Card>

      {step === 0 && (
        <div className="grid items-start gap-5 lg:grid-cols-[1fr_1.04fr]">
          <div className="space-y-5">
            <Panel icon={<User />} title="Seller Information" body="grid gap-x-6 gap-y-3 px-5 pt-3 pb-6 sm:grid-cols-2">
              <Field label="Seller Name" required><Input icon={<User />} placeholder="Enter seller's full name" value={f.seller.name} onChange={(e) => seller({ name: e.target.value })} /></Field>
              <Field label="Mobile Number" required><Input icon={<Phone />} inputMode="tel" placeholder="98XXXXXXXX" value={f.seller.phone} onBlur={known} onChange={(e) => seller({ phone: e.target.value })} /></Field>
              <Field label="Address"><Input icon={<MapPin />} placeholder="Enter address" value={f.seller.address} onChange={(e) => seller({ address: e.target.value })} /></Field>
              <Field label="Citizenship No." optional><Input icon={<IdCard />} placeholder="e.g. 12-01-74-XXXXX" value={f.seller.citizenship_no} onChange={(e) => seller({ citizenship_no: e.target.value })} /></Field>
            </Panel>
            <Panel icon={<Motorbike />} title="Motorcycle Details" body="px-6 pt-3 pb-6">
              <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
                <Pick label="Brand" required><Select value={f.bike.brand} onChange={(brand) => bike({ brand })} placeholder="Select brand" options={options(BRANDS)} /></Pick>
                <Field label="Model" required><Input placeholder="e.g. Pulsar 220F" value={f.bike.model} onChange={(e) => bike({ model: e.target.value })} /></Field>
              </div>
              <div className="mt-2 grid gap-x-6 gap-y-2 sm:grid-cols-3">
                <Field label="Registration No." required><Input icon={<RectangleEllipsis />} placeholder="e.g. Lu 45 Pa 1234" value={f.bike.registration_no} onChange={(e) => bike({ registration_no: e.target.value })} /></Field>
                <Field label="Engine No."><Input icon={<Cpu />} placeholder="Engine number" value={f.bike.engine_no} onChange={(e) => bike({ engine_no: e.target.value })} /></Field>
                <Field label="Chassis No."><Input icon={<BikeIcon />} placeholder="Chassis number" value={f.bike.chassis_no} onChange={(e) => bike({ chassis_no: e.target.value })} /></Field>
                <Field label="Year" optional><Input icon={<Calendar />} inputMode="numeric" maxLength={4} placeholder="e.g. 2020" value={f.bike.year} onChange={(e) => bike({ year: e.target.value.replace(/\D/g, '') })} /></Field>
                <Pick label="Color"><Select value={f.bike.color} onChange={(color) => bike({ color })} placeholder="Select color" options={options(COLOURS)} /></Pick>
                <Field label="CC"><Input icon={<Gauge />} inputMode="numeric" maxLength={4} placeholder="e.g. 220" value={f.bike.cc} onChange={(e) => bike({ cc: e.target.value.replace(/\D/g, '') })} /></Field>
              </div>
              <div className="mt-2 flex flex-wrap items-end gap-x-5 gap-y-2">
                <Pick label="Current Condition">
                  <div role="radiogroup" className="flex flex-wrap gap-3">
                    {CONDITIONS.map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={f.bike.condition === k} onClick={() => bike({ condition: k })} className={cn('flex h-10 items-center gap-2.5 rounded-lg border px-3 text-[1rem]', f.bike.condition === k ? 'border-aqua bg-aqua-pale' : 'border-field bg-[#f8fbff]')}><i className={cn('grid size-[1.15rem] place-items-center rounded-full border-[1.5px]', f.bike.condition === k ? 'border-[#01926a] bg-[#01a474]' : 'border-ocean-3')}>{f.bike.condition === k && <i className="size-2 rounded-full bg-white" />}</i>{l}</button>)}
                  </div>
                </Pick>
                <Field label="Odometer" className="min-w-28 flex-1"><Input inputMode="numeric" maxLength={7} placeholder="km" value={f.bike.odometer} onChange={(e) => bike({ odometer: e.target.value.replace(/\D/g, '') })} /></Field>
              </div>
            </Panel>
          </div>
          <div className="space-y-5">
            <Panel icon={<Wallet />} title="Purchase Details" body="grid gap-x-6 gap-y-2 px-5 pt-2 pb-4 sm:grid-cols-2">
              <Pick label="Purchase Date" required><DatePicker label="Purchase date" value={f.purchase_date} onChange={(d) => setF((x) => ({ ...x, purchase_date: d, initial: { ...x.initial, paid_on: x.initial.paid_on === x.purchase_date ? d : x.initial.paid_on } }))} /></Pick>
              <Pick label="Branch" required><BranchSelect value={f.branch_id} onChange={(branch_id) => set({ branch_id })} disabled={f.documents.length > 0} /></Pick>
              <Field label="Purchase Price (NPR)" required><MoneyInput icon={<Wallet />} value={f.price} onChange={(v) => set({ price: v })} /></Field>
              <Pick label="Payment Method" required><Select value={f.method} onChange={(method) => setF((x) => ({ ...x, method, initial: { ...x.initial, method } }))} options={options(METHODS)} /></Pick>
              <Field label="Initial Note" optional className="sm:col-span-2"><Input icon={<FileText />} placeholder="e.g. Paid advance, pending documents, etc." value={f.note} onChange={(e) => set({ note: e.target.value })} /></Field>
            </Panel>
            <Panel icon={<ImageIcon />} title="Photos & Documents" body="px-5 pt-2 pb-5">
              <b className="block text-[0.98rem]">Bike Photos</b><p className="mb-3 text-[0.95rem] text-navy">Upload bike photos (front, back, sides, engine, etc.)</p>
              <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4"><AddTile label="Add Photos" busy={up === 'photo'} onClick={() => add('photo')} />{photos.map((d) => <Shot key={d.path} doc={d} onRemove={() => drop(d.path)} />)}</div>
              <p className="mt-4 mb-2 text-[1rem]"><b>Documents</b> (Optional)</p>
              <div className="flex flex-wrap justify-between gap-x-2.5 gap-y-2 text-[0.88rem]">{DOC_KINDS.map(([k, l]) => { const has = papers.filter((d) => d.kind === k); return <Checkbox key={k} checked={has.length > 0} onChange={(on) => (on ? void add(k) : has.forEach((d) => drop(d.path)))}>{up === k ? 'Uploading…' : l}</Checkbox>; })}</div>
            </Panel>
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="grid items-start gap-3.5 lg:grid-cols-[1.22fr_1fr]">
          <div className="space-y-3.5">
            <Panel icon={<Wallet />} title="Payment Details" body="px-4 pt-2 pb-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <Mini icon={<Wallet />} value={npr(price)} label="Purchase Price" tone="bg-[#e3f0fe]" badge="bg-[#cbe2fb] text-ocean-3" />
                <Mini icon={<CircleCheck />} value={npr(paid)} label="Paid (Advance)" tone="bg-aqua-pale" badge="bg-[#bff2dc] text-aqua-ink" />
                <Mini icon={<Hourglass />} value={npr(price - paid)} label="Remaining Balance" tone="bg-[#f8f1ea]" badge="bg-[#ffe3c2] text-[#c46a05]" />
              </div>
              <div className="mt-3 grid gap-x-5 gap-y-3 sm:grid-cols-3">
                <Field label="Initial Payment (NPR)" required><MoneyInput value={f.initial.amount} onChange={(amount) => initial({ amount })} /></Field>
                <Pick label="Payment Date" required><DatePicker label="Payment date" value={f.initial.paid_on} onChange={(paid_on) => initial({ paid_on })} /></Pick>
                <Pick label="Payment Method" required><Select value={f.initial.method} onChange={(method) => initial({ method })} options={options(METHODS)} /></Pick>
                <Field label="Payment Note" optional className="sm:col-span-3"><Input placeholder="e.g. Advance paid at the time of purchase" value={f.initial.note} onChange={(e) => initial({ note: e.target.value })} /></Field>
              </div>
              {f.initial.amount !== '' && <NextDue className="mt-3" left={price - paid} from={f.purchase_date} value={f.due_date || ''} onChange={(due_date) => set({ due_date })} />}
              <p className="mt-2 text-[0.88rem] text-slate">Paid part in cash and part online? Enter the cash part above, then use <b>Add Payment</b> below for the online part.</p>
            </Panel>
            <Panel icon={<UsersRound />} title="Seller Payment History" action={<Button size="sm" onClick={() => setPayment({ at: -1, f: { amount: '', paid_on: today(), method: 'Cash', note: '' } })}><Plus className="size-4" /> Add Payment</Button>} body="p-3 pt-0">
              <Table dense min="38rem" head={<><th>#</th><th>Date</th><th>Amount (NPR)</th><th>Payment Method</th><th>Note</th><th>Recorded By</th><th /></>}>
                {pays.map((p, i) => <tr key={p.at}><td className="font-bold">{i + 1}</td><td>{date(p.paid_on)}</td><td>{num(parseMoney(p.amount))}</td><td>{p.method}</td><td>{p.note || (p.at < 0 ? 'Initial advance' : '—')}</td><td>{profile.full_name}</td><td className="text-right whitespace-nowrap">{p.at >= 0 && <button type="button" aria-label="Edit payment" className="p-1" onClick={() => setPayment({ at: p.at, f: f.payments[p.at] })}><Pencil className="size-[1.15rem]" /></button>}<button type="button" aria-label="Remove payment" className="ml-2 p-1 text-danger" onClick={() => (p.at < 0 ? initial({ amount: '0' }) : set({ payments: f.payments.filter((_, n) => n !== p.at) }))}><Trash2 className="size-[1.15rem]" /></button></td></tr>)}
                {!pays.length && <tr><td colSpan={7} className="py-3! text-center text-slate">No payment yet</td></tr>}
              </Table>
              <Total><span>Total Paid: <span className="text-aqua-ink">{npr(paid)}</span></span><span className="font-normal">|</span><span>Remaining: <span className="text-aqua-ink">{npr(price - paid)}</span></span></Total>
            </Panel>
            <Panel icon={<Wrench />} title="Reconditioning / Repair Cost" note="(Optional)" action={<Button size="sm" variant="outline" onClick={() => setExpense({ at: -1, f: { ...blankExpense() } })}><Plus className="size-4" /> Add Expense</Button>} body="p-3 pt-0">
              <p className="mb-2 pl-10 text-[0.92rem] text-navy">Add expenses for repair, service or reconditioning of this bike.</p>
              <Table dense min="34rem" head={<><th>#</th><th>Expense Date</th><th>Category</th><th>Description</th><th>Amount (NPR)</th><th /></>}>
                {f.expenses.map((e, i) => <tr key={i}><td className="font-bold">{i + 1}</td><td>{date(e.expense_date)}</td><td>{catName(e.category_id)}</td><td>{e.description}</td><td>{num(parseMoney(e.amount))}</td><td className="text-right whitespace-nowrap"><button type="button" aria-label="Edit expense" className="p-1" onClick={() => setExpense({ at: i, f: e })}><Pencil className="size-[1.15rem]" /></button><button type="button" aria-label="Remove expense" className="ml-2 p-1 text-danger" onClick={() => set({ expenses: f.expenses.filter((_, n) => n !== i) })}><Trash2 className="size-[1.15rem]" /></button></td></tr>)}
                {!f.expenses.length && <tr><td colSpan={6} className="py-3! text-center text-slate">No repair cost yet</td></tr>}
              </Table>
              <Total><span>Total Reconditioning Cost: <span className="text-aqua-ink">{npr(repair)}</span></span></Total>
            </Panel>
          </div>
          <div className="space-y-4">
            <Panel icon={<FileText />} title="Purchase Documents" body="px-4 pt-0 pb-5">
              <p className="mb-3 text-[0.96rem] text-navy">Upload and manage purchase related documents.</p>
              <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">{papers.map((d) => <Shot key={d.path} paper doc={d} onRemove={() => drop(d.path)} />)}<PaperTile busy={up !== '' && up !== 'photo'} add={add} /></div>
            </Panel>
            <Panel icon={<Coins />} title="Cost Summary" body="px-4 pt-1">
              {([['Purchase Price', price], ['Total Reconditioning Cost', repair]] as const).map(([l, v]) => <p key={l} className="flex justify-between border-b border-line px-3 py-2 text-[1.06rem]"><span>{l}</span><span>{npr(v)}</span></p>)}
              <p className="flex justify-between rounded-lg bg-aqua-pale px-3.5 py-2.5 text-[1.08rem] font-bold"><span>Total Investment (Cost Price)</span><span className="text-[1.2rem]">{npr(cost)}</span></p>
            </Panel>
            <Panel icon={<Tag />} title="Selling Information" note="(Optional)" body="grid grid-cols-2 gap-8 px-6 pt-4 pb-12 max-sm:gap-4">
              <Field label="Expected Selling Price (NPR)"><MoneyInput value={f.expected_price} onChange={(expected_price) => set({ expected_price })} /></Field>
              <Pick label="Expected Profit"><p className={cn('flex h-[2.4rem] items-center gap-3 rounded-lg px-4 text-[1.2rem] font-bold max-lg:h-11', profit !== null && profit < 0 ? 'bg-[#ffe3e3] text-danger' : 'bg-aqua-pale text-aqua-ink')}><ChartNoAxesColumnIncreasing className="size-5 shrink-0" /><span className="truncate">{profit === null ? '—' : npr(profit)}</span></p></Pick>
            </Panel>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="grid items-start gap-3.5 lg:grid-cols-3">
          <Review icon={<Motorbike />} title="Motorcycle" onEdit={() => setStep(0)} rows={[['Bike', `${f.bike.brand} ${f.bike.model}`], ['Registration No.', f.bike.registration_no.toUpperCase()], ['Engine No.', f.bike.engine_no], ['Chassis No.', f.bike.chassis_no], ['Year', f.bike.year], ['Color', f.bike.color], ['CC', f.bike.cc], ['Odometer', f.bike.odometer && `${num(Number(f.bike.odometer))} km`], ['Condition', <Chip key="c" tone={f.bike.condition === 'good' ? 'mint' : 'amber'}>{CONDITIONS.find((c) => c[0] === f.bike.condition)![1]}</Chip>]]} />
          <Review icon={<User />} title="Seller & Purchase" onEdit={() => setStep(0)} rows={[['Seller', f.seller.name], ['Mobile', f.seller.phone], ['Address', f.seller.address], ['Citizenship No.', f.seller.citizenship_no], ['Branch', `${branchName(Number(f.branch_id))} Branch`], ['Purchase Date', date(f.purchase_date)], ['Payment Method', f.method], ['Photos', photos.length], ['Documents', papers.length]]} />
          <Review icon={<Coins />} title="Money" onEdit={() => setStep(1)} rows={[['Purchase Price', npr(price)], ['Paid to Seller', npr(paid)], ['Remaining to Seller', npr(price - paid)], ...(paid < price ? [['Next Payment Date', date(f.due_date)] as [string, string]] : []), ['Reconditioning Cost', npr(repair)], ['Total Investment', <b key="t">{npr(cost)}</b>], ['Expected Selling Price', f.expected_price ? `NPR ${f.expected_price}` : ''], ['Expected Profit', profit === null ? '' : <b key="p" className={profit < 0 ? 'text-danger' : 'text-aqua-ink'}>{npr(profit)}</b>]]} />
        </div>
      )}

      <div className="mt-6 flex flex-wrap justify-between gap-3 border-t border-white/70 pt-5">
        {step === 0 ? <Button variant="white" size="lg" onClick={cancel}><X className="size-5" /> Cancel</Button> : <Button variant="white" size="lg" onClick={() => setStep(step - 1)}><ArrowLeft className="size-5" /> Back: {STEPS[step - 1]}</Button>}
        <div className="flex flex-wrap gap-4 max-sm:w-full max-sm:*:flex-1">
          <Button variant="white" size="lg" busy={busy && step < 2} onClick={saveDraft}><Save className="size-6" /> Save as Draft</Button>
          {step < 2 ? <Button size="lg" className="font-bold" onClick={next}>Next: {STEPS[step + 1]} <ArrowRight className="size-6" /></Button> : <Button size="lg" className="font-bold" busy={busy} onClick={save}><Check className="size-6" /> Save Purchase</Button>}
        </div>
      </div>

      {expense && (
        <Dialog open onClose={() => setExpense(null)} title={expense.at < 0 ? 'Add expense' : 'Edit expense'}>
          <form onSubmit={(e) => { e.preventDefault(); if (!expense.f.category_id) return void toast.error('Choose an expense category.'); if (!parseMoney(expense.f.amount)) return void toast.error('Enter the amount.'); set({ expenses: expense.at < 0 ? [...f.expenses, expense.f] : f.expenses.map((x, i) => (i === expense.at ? expense.f : x)) }); setExpense(null); }}>
            <ExpenseFields f={expense.f} set={(p) => setExpense({ ...expense, f: { ...expense.f, ...p } })} branch={f.branch_id} />
            <div className="mt-5 flex justify-end gap-3"><Button variant="line" onClick={() => setExpense(null)}>Cancel</Button><Button type="submit">Save expense</Button></div>
          </form>
        </Dialog>
      )}
      {payment && (
        <Dialog open onClose={() => setPayment(null)} title={payment.at < 0 ? 'Add payment' : 'Edit payment'} sub={`Remaining balance: ${npr(price - paid)}`}>
          <form onSubmit={(e) => { e.preventDefault(); if (!parseMoney(payment.f.amount)) return void toast.error('Enter the amount.'); set({ payments: payment.at < 0 ? [...f.payments, payment.f] : f.payments.map((x, i) => (i === payment.at ? payment.f : x)) }); setPayment(null); }}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Amount (NPR)" required><MoneyInput value={payment.f.amount} onChange={(amount) => setPayment({ ...payment, f: { ...payment.f, amount } })} /></Field>
              <Pick label="Payment Method" required><Select value={payment.f.method} onChange={(method) => setPayment({ ...payment, f: { ...payment.f, method } })} options={options(METHODS)} /></Pick>
              <Pick label="Payment Date" required><DatePicker value={payment.f.paid_on} onChange={(paid_on) => setPayment({ ...payment, f: { ...payment.f, paid_on } })} /></Pick>
              <Field label="Note" optional><Input value={payment.f.note} onChange={(e) => setPayment({ ...payment, f: { ...payment.f, note: e.target.value } })} /></Field>
            </div>
            <div className="mt-5 flex justify-end gap-3"><Button variant="line" onClick={() => setPayment(null)}>Cancel</Button><Button type="submit">Save payment</Button></div>
          </form>
        </Dialog>
      )}
    </>
  );
}

const PaperTile = ({ busy, add }: { busy: boolean; add: (kind: string) => void }) => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <AddTile label="Add Document" busy={busy} onClick={() => setOpen(true)} className="h-full min-h-32" />
      <Dialog open={open} onClose={() => setOpen(false)} title="What are you adding?"><div className="grid gap-2">{DOC_KINDS.map(([k, l]) => <Button key={k} variant="line" className="justify-start" onClick={() => { setOpen(false); add(k); }}><FileText className="size-5" /> {l}</Button>)}</div></Dialog>
    </>
  );
};
const Review = ({ icon, title, rows, onEdit }: { icon: ReactNode; title: string; rows: [string, ReactNode][]; onEdit: () => void }) => (
  <Panel icon={icon} title={title} action={<Button size="sm" variant="outline" onClick={onEdit}><Pencil className="size-4" /> Edit</Button>} body="px-5 pb-5">
    <dl>{rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4 border-b border-line py-2.5 text-[1.02rem] last:border-0"><dt className="text-navy">{k}</dt><dd className="min-w-0 text-right font-medium break-words">{v || v === 0 ? v : <span className="text-slate">—</span>}</dd></div>)}</dl>
  </Panel>
);
