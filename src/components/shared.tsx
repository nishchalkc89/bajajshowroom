import { createContext, useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, Calendar, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Download, FileSpreadsheet, FileText, House, MapPin, Plus, Search, Upload } from 'lucide-react';
import { Button, Dialog, fieldBox, Input, Menu, MenuItem, Popover, Select, Textarea } from './ui';
import { cn } from '@/lib/utils';
import { date, initials, isoDay, npr, today } from '@/lib/format';
import { makePeriod, periodName, periodRange, PERIODS, type Period } from '@/lib/period';
import { emiPlan } from '@/lib/dues';
import { bikeName, dueTone, STATUS, useApp, useBranches, type Bike, type Status } from '@/lib/data';
import { IMAGES_PDF, openFile, pickFiles, uploadFile, useFileUrl } from '@/lib/files';
import { runExport, type Sheet } from '@/lib/export';

// ---------------------------------------------------------------- brand
export const Logo = ({ dark, className }: { dark?: boolean; className?: string }) => (
  <span className={cn('inline-flex flex-col items-center font-brand leading-none', className)}>
    <span className={cn('logo-mask block h-[1.95em] w-[6.3em]', dark ? 'bg-linear-to-r from-ocean-2 to-[#0e94a2]' : 'bg-white')} />
    <span className={cn('mt-[0.05em] text-[1.95em] font-bold tracking-[-0.02em]', dark ? 'text-ocean' : 'text-white')}>
      Moto<span className={dark ? 'text-[#12905f]' : 'text-aqua-bright'}>Ledger</span>
    </span>
    <span className={cn('mt-[-0.1em] text-[0.87em] font-medium whitespace-nowrap', dark ? 'text-ocean' : 'text-[#dcecf2]')}>Recondition &amp; Resale System</span>
  </span>
);

// ---------------------------------------------------------------- page frame
export const PageHead = ({ title, note, sub, crumbs, actions }: { title: string; note?: ReactNode; sub: string; crumbs?: [string, string?][]; actions?: ReactNode }) => (
  <header className="mb-3.5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
    <div className="min-w-0">
      {crumbs && (
        <nav aria-label="Breadcrumb" className="mb-1 flex items-center gap-2 text-[0.94rem] text-ocean-3">
          <Link to="/dashboard" aria-label="Dashboard"><House className="size-[1.1rem] fill-ocean-3" /></Link>
          {crumbs.map(([label, to], i) => (
            <span key={label} className="flex items-center gap-2">
              <ChevronRight className="size-3.5" />
              {to ? <Link to={to} className="hover:underline">{label}</Link> : <span className={i ? 'font-semibold text-ink' : 'text-navy'}>{label}</span>}
            </span>
          ))}
        </nav>
      )}
      <h1 className="text-[1.95rem] leading-[1.15] font-extrabold tracking-[-0.025em] text-ink max-sm:text-[1.6rem]">{title} {note}</h1>
      <p className="mt-0.5 text-[1.06rem] text-navy">{sub}</p>
    </div>
    {actions && <div className="flex flex-wrap items-center gap-3.5">{actions}</div>}
  </header>
);

export const Card = ({ className, children }: { className?: string; children: ReactNode }) => <section className={cn('min-w-0 rounded-xl border border-white/90 bg-card shadow-card', className)}>{children}</section>;

export const Panel = ({ icon, title, note, action, children, className, plain, body }: { icon?: ReactNode; title: ReactNode; note?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; plain?: boolean; body?: string }) => (
  <Card className={cn('flex flex-col overflow-hidden', className)}>
    <div className={cn('flex min-h-[2.75rem] flex-wrap items-center justify-between gap-2 px-4 py-1.5 max-sm:px-4', !plain && 'bg-linear-to-b from-[#edf4fc] to-[#e9f2fc]')}>
      <h2 className="flex items-center gap-3 text-[1.25rem] leading-tight font-bold tracking-[-0.02em] text-navy [&>svg]:size-[1.6rem] [&>svg]:shrink-0 [&>svg]:stroke-[1.8]">
        {icon}
        <span>{title} {note && <span className="text-[1.08rem] font-normal">{note}</span>}</span>
      </h2>
      {action}
    </div>
    <div className={cn('min-w-0 flex-1 p-4 pt-3', body)}>{children}</div>
  </Card>
);

// ---------------------------------------------------------------- figures
export const Delta = ({ value, plain, suffix, onDark }: { value: number | null; plain?: boolean; suffix?: string; onDark?: boolean }) => {
  if (value === null) return null;
  const up = value >= 0;
  const text = `${plain ? '' : up ? '+' : '-'}${Math.abs(value) > 999 ? '999+' : Math.abs(value).toFixed(Math.abs(value) < 10 ? 1 : 0).replace(/\.0$/, '')}%${suffix || ''}`;
  return (
    <span title="Compared with the same days of the period before" className={cn('inline-flex items-center gap-0.5 text-[0.82rem] font-bold whitespace-nowrap', !plain && 'rounded-md px-1.5 py-0.5', up ? (plain ? 'text-[#0b8a3c]' : onDark ? 'bg-[#5cc9b4]/80 text-ocean' : 'bg-aqua-soft text-[#035c3d]') : plain ? 'text-danger' : 'bg-[#ffd9d9] text-[#a51220]')}>
      {up ? <ArrowUp className="size-[1em]" strokeWidth={3} /> : <ArrowDown className="size-[1em]" strokeWidth={3} />}{text}
    </span>
  );
};

const TONES = { blue: 'bg-[#cfe7fd] text-ocean-3', mint: 'bg-[#cdf5e6] text-[#0a8a5e]', indigo: 'bg-[#d5e6fd] text-sky-ink', teal: 'bg-[#d3eef6] text-[#0c6c80]', amber: 'bg-[#ffe6bf] text-[#c46a05]', dark: 'bg-ocean-3 text-white' };
export type Tone = keyof typeof TONES;
export const Badge = ({ tone, children, className }: { tone: Tone; children: ReactNode; className?: string }) => (
  <span className={cn('grid size-[3.9rem] shrink-0 place-items-center rounded-full [&>svg]:size-[2.1rem] [&>svg]:stroke-[1.7]', TONES[tone], className)}>{children}</span>
);
export const Stat = ({ icon, value, label, delta, tone = 'blue', dark, mint, labelFirst, tip, className }: { icon: ReactNode; value: ReactNode; label: ReactNode; delta?: number | null; tone?: Tone; dark?: boolean; mint?: boolean; labelFirst?: boolean; tip?: string; className?: string }) => (
  <Card className={cn('relative flex items-center gap-3.5 px-3.5 py-2.5', dark && 'card-dark border-transparent text-white', mint && 'bg-linear-to-r from-[#dff8ec] to-card', className)}>
    <Badge tone={tone} className={dark ? 'bg-white/10 text-aqua-bright' : undefined}>{icon}</Badge>
    <div className="min-w-0" title={tip}>
      {labelFirst && <p className="text-[0.95rem] text-navy">{label}</p>}
      <p className="text-[1.45rem] whitespace-nowrap leading-tight font-bold tracking-[-0.03em] tabular-nums">{value}</p>
      {!labelFirst && <p className={cn('text-[1rem] leading-snug', dark ? 'text-[#e3f3f8]' : 'text-navy')}>{label}</p>}
      {labelFirst && delta !== undefined && <Delta value={delta} plain />}
    </div>
    {!labelFirst && delta !== undefined && delta !== null && <span className="absolute top-2.5 right-3"><Delta value={delta} onDark={dark} /></span>}
  </Card>
);
export const Grid = ({ cols, children, className }: { cols: string; children: ReactNode; className?: string }) => <div className={cn('mb-3.5 grid gap-3.5', cols, className)}>{children}</div>;

// ---------------------------------------------------------------- chips
const CHIPS = { mint: 'bg-aqua-soft text-[#023f2b]', blue: 'bg-sky-soft text-sky-ink', grey: 'bg-[#d3e0ec] text-ink', amber: 'bg-amber-soft text-[#6b3b00]', red: 'bg-[#ffd9d9] text-[#a51220]' };
export const Chip = ({ tone, children, className }: { tone: keyof typeof CHIPS; children: ReactNode; className?: string }) => <span className={cn('inline-flex items-center justify-center rounded-full px-2.5 py-[0.2rem] text-[0.84rem] leading-tight font-semibold whitespace-nowrap', CHIPS[tone], className)}>{children}</span>;
export const StatusChip = ({ status, className }: { status: Status; className?: string }) => <Chip tone={status === 'ready_for_sale' ? 'mint' : status === 'sold' ? 'grey' : 'blue'} className={className}>{STATUS[status]}</Chip>;
export const BranchChip = ({ id }: { id: number | null | undefined }) => {
  const { name, branches } = useBranches();
  return <Chip tone={branches.findIndex((b) => b.id === id) % 2 ? 'blue' : 'mint'} className="min-w-[4.2rem]">{name(id)}</Chip>;
};
const TRANSFER = { pending: ['amber', 'Pending Approval'], approved: ['mint', 'Approved'], in_transit: ['blue', 'In Transit'], completed: ['mint', 'Completed'], rejected: ['red', 'Rejected'], cancelled: ['grey', 'Cancelled'] } as const;
export const TransferChip = ({ status }: { status: keyof typeof TRANSFER }) => <Chip tone={TRANSFER[status][0]} className="min-w-[6.6rem]">{TRANSFER[status][1]}</Chip>;
const plusDays = (from: string, n: number) => new Date(Date.parse(`${from}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
/** Asked whenever money is left owing: when will the rest be paid? */
export const NextDue = ({ left, value, onChange, from, who = 'paid', className }: { left: number; value: string; onChange: (d: string) => void; from?: string; who?: string; className?: string }) => {
  if (left <= 0) return null;
  const start = from || today();
  return (
    <div className={cn('rounded-lg border border-[#f3d39b] bg-[#fff7e8] px-3 py-2.5', className)}>
      <p className="mb-2 text-[0.95rem] font-semibold text-[#8a5200]">{npr(left)} is still due. When will it be {who}? <span className="text-danger">*</span></p>
      <div className="flex flex-wrap items-center gap-2">
        <DatePicker future label="Next payment date" className="w-48 bg-white" value={value} onChange={onChange} />
        {([[7, '1 week'], [15, '15 days'], [30, '1 month']] as const).map(([n, t]) => (
          <button key={n} type="button" onClick={() => onChange(plusDays(start, n))} className={cn('rounded-full border px-3 py-1 text-[0.88rem] font-semibold', value === plusDays(start, n) ? 'border-[#12905f] bg-[#12905f] text-white' : 'border-[#e5c48a] bg-white text-[#8a5200] hover:bg-[#fff0d6]')}>{t}</button>
        ))}
      </div>
    </div>
  );
};

export type EmiForm = { count: string; every: 'month' | 'week'; start: string };
export const blankEmi = (): EmiForm => ({ count: '3', every: 'month', start: '' });
/** Number of installments, how often and the first date, with the schedule they make. */
export const EmiFields = ({ left, value, onChange, from, className }: { left: number; value: EmiForm; onChange: (v: EmiForm) => void; from?: string; className?: string }) => {
  const start = from || today();
  const plan = value.start && Number(value.count) >= 2 ? emiPlan({ emi_count: Number(value.count), emi_every: value.every, emi_start: value.start, emi_total: left, emi_paid_before: 0 }, 0) : null;
  return (
    <div className={cn('rounded-lg border border-[#b9dcf7] bg-[#eef7ff] px-3 py-2.5', className)}>
      <p className="mb-2 text-[0.95rem] font-semibold text-ocean-2">{npr(left)} in installments (EMI) <span className="text-danger">*</span></p>
      <div className="flex flex-wrap items-center gap-2">
        <Select aria-label="Number of installments" className="w-40 bg-white" value={value.count} onChange={(count) => onChange({ ...value, count })} options={[2, 3, 4, 5, 6, 8, 9, 10, 12, 15, 18, 24, 36].map((n) => ({ value: String(n), label: `${n} installments` }))} />
        <Select aria-label="How often" className="w-32 bg-white" value={value.every} onChange={(every) => onChange({ ...value, every: every as 'month' })} options={[{ value: 'month', label: 'Monthly' }, { value: 'week', label: 'Weekly' }]} />
        <span className="text-[0.92rem] text-navy">first on</span>
        <DatePicker future label="First installment date" className="w-44 bg-white" value={value.start} onChange={(d) => onChange({ ...value, start: d })} />
        {([[7, '1 week'], [30, '1 month']] as const).map(([n, t]) => <button key={n} type="button" onClick={() => onChange({ ...value, start: plusDays(start, n) })} className="rounded-full border border-[#9cc9ee] bg-white px-3 py-1 text-[0.86rem] font-semibold text-ocean-2 hover:bg-[#e2f0fc]">{t}</button>)}
      </div>
      {plan && <p className="mt-2 text-[0.92rem] text-navy"><b>{plan.count} × {npr(plan.each)}</b>{plan.rows[plan.count - 1].amount !== plan.each && ` (last one ${npr(plan.rows[plan.count - 1].amount)})`} {plan.every === 'week' ? 'every week' : 'every month'} · first on <b>{date(plan.rows[0].date)}</b> · cleared on <b>{date(plan.last)}</b></p>}
    </div>
  );
};

/** "Due 40,000 · next Jan 5": the balance and when it is expected. Red once the date has passed. */
export const DueNote = ({ left, on, className }: { left: number; on: string | null | undefined; className?: string }) => {
  if (left <= 0) return null;
  const tone = dueTone(on);
  return (
    <span className={cn('block text-[0.84rem] leading-tight whitespace-nowrap', tone === 'late' ? 'font-bold text-danger' : tone === 'soon' ? 'font-semibold text-[#b26a00]' : 'text-slate', className)}>
      {on ? `${tone === 'late' ? 'Overdue since' : 'Next payment'} ${date(on)}` : 'Next payment date not set'}
    </span>
  );
};
export const PayChip = ({ paid, total }: { paid: number; total: number }) => <Chip tone={paid >= total ? 'mint' : paid > 0 ? 'amber' : 'red'}>{paid >= total ? 'Paid' : paid > 0 ? 'Partial Paid' : 'Unpaid'}</Chip>;

// ---------------------------------------------------------------- tables
export const Table = ({ head, children, min = '44rem', className, dense }: { head: ReactNode; children: ReactNode; min?: string; className?: string; dense?: boolean }) => (
  <div className={cn('thin-scroll relative overflow-x-auto', className)}>
    <table style={{ '--min': min } as CSSProperties} className={cn('w-full min-w-(--min) lg:min-w-0 [&_td]:whitespace-nowrap border-collapse text-[0.88rem] tabular-nums [&_tbody_tr]:border-b [&_tbody_tr]:border-line [&_tbody_tr:last-child]:border-0 [&_td]:px-2 [&_th]:bg-band [&_th]:px-2 [&_th]:py-2 [&_th]:text-left [&_th]:text-[0.84rem] [&_th]:font-bold [&_th]:whitespace-nowrap [&_th:first-child]:rounded-l-lg [&_th:last-child]:rounded-r-lg', dense ? 'lg:text-[0.83rem] lg:[&_td]:px-[0.3rem] lg:[&_th]:px-[0.3rem] lg:[&_th]:text-[0.79rem] [&_td]:py-1 lg:[&_td_img]:w-[3.1rem] lg:[&_td_a]:gap-1.5 lg:[&_td_.rounded-full]:text-[0.8rem] lg:[&_td_.rounded-full]:px-2' : '[&_td]:py-1.5')}>
      <thead><tr>{head}</tr></thead>
      <tbody>{children}</tbody>
    </table>
  </div>
);
export const Empty = ({ children = 'Nothing here yet.', span }: { children?: ReactNode; span?: number }) => {
  const inner = <div className="px-4 py-10 text-center text-slate">{children}</div>;
  return span ? <tr><td colSpan={span}>{inner}</td></tr> : inner;
};

export function usePaged<T>(rows: T[], size: number) {
  const [page, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const at = Math.min(page, pages);
  return { rows: rows.slice((at - 1) * size, at * size), page: at, pages, setPage, start: (at - 1) * size, total: rows.length, size };
}
export const Pager = ({ p, noun }: { p: Omit<ReturnType<typeof usePaged>, 'rows'>; noun: string }) => {
  const { page, pages, setPage, start, total, size } = p;
  const list = pages <= 6 ? Array.from({ length: pages }, (_, i) => i + 1) : [...new Set([1, 2, 3, page - 1, page, page + 1, pages])].filter((n) => n > 0 && n <= pages).sort((a, b) => a - b);
  const box = 'grid size-9 place-items-center rounded-lg font-semibold';
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-3 pl-1">
      <p className="text-[0.96rem] text-navy">{total ? <>Showing <b className="font-semibold">{start + 1} – {Math.min(start + size, total)}</b> of <b className="font-semibold">{total}</b> {noun}</> : `No ${noun}`}</p>
      {pages > 1 && (
        <nav className="flex items-center gap-1.5" aria-label="Pages">
          <button type="button" aria-label="Previous page" disabled={page === 1} onClick={() => setPage(page - 1)} className={cn(box, 'bg-white shadow-soft disabled:opacity-40')}><ChevronLeft className="size-5" /></button>
          {list.map((n, i) => (
            <span key={n} className="flex items-center gap-1.5">
              {i > 0 && n - list[i - 1] > 1 && <span className="px-1">…</span>}
              <button type="button" aria-current={n === page ? 'page' : undefined} onClick={() => setPage(n)} className={cn(box, n === page ? 'btn-green text-white' : 'hover:bg-band')}>{n}</button>
            </span>
          ))}
          <button type="button" aria-label="Next page" disabled={page === pages} onClick={() => setPage(page + 1)} className={cn(box, 'bg-white shadow-soft disabled:opacity-40')}><ChevronRight className="size-5" /></button>
        </nav>
      )}
    </div>
  );
};

// ---------------------------------------------------------------- pictures
export const BikeThumb = ({ path, className }: { path?: string | null; className?: string }) => {
  const url = useFileUrl(path);
  return <img src={url || '/assets/bike.webp'} alt="" loading="lazy" className={cn('h-[2.6rem] w-[4.4rem] shrink-0 rounded-md object-contain mix-blend-multiply', className)} />;
};
export const Avatar = ({ name, path, className }: { name: string; path?: string | null; className?: string }) => {
  const url = useFileUrl(path);
  return url ? <img src={url} alt="" className={cn('size-12 shrink-0 rounded-full object-cover', className)} /> : <span className={cn('grid size-12 shrink-0 place-items-center rounded-full bg-[#cfe3f8] font-bold text-ink', className)}>{initials(name)}</span>;
};
export const BikeCell = ({ bike, paren, link = true }: { bike?: Bike; paren?: boolean; link?: boolean }) => {
  if (!bike) return <span className="text-slate">—</span>;
  const inner = (
    <>
      <BikeThumb path={bike.photo_path} />
      <span className="min-w-0 leading-tight"><b className="block font-semibold whitespace-nowrap text-ink">{bikeName(bike)}</b><span className="whitespace-nowrap text-navy">{paren ? `(${bike.registration_no})` : bike.registration_no}</span></span>
    </>
  );
  return link ? <Link to={`/bikes/${bike.id}`} className="flex items-center gap-2 hover:[&_b]:underline">{inner}</Link> : <span className="flex items-center gap-3">{inner}</span>;
};

// ---------------------------------------------------------------- form pieces
export const Field = ({ label, required, optional, children, className }: { label: string; required?: boolean; optional?: boolean; children: ReactNode; className?: string }) => (
  <label className={cn('block min-w-0', className)}>
    <span className="mb-0.5 block text-[0.9rem] font-semibold text-navy">{label} {required && <span className="text-danger">*</span>}{optional && <span className="font-normal">(Optional)</span>}</span>
    {children}
  </label>
);
/** Not a <label>: pickers inside are buttons, and a label would click them twice. */
export const Pick = ({ label, required, optional, children, className }: { label: string; required?: boolean; optional?: boolean; children: ReactNode; className?: string }) => (
  <div role="group" aria-label={label} className={cn('min-w-0', className)}>
    <span className="mb-0.5 block text-[0.9rem] font-semibold text-navy">{label} {required && <span className="text-danger">*</span>}{optional && <span className="font-normal">(Optional)</span>}</span>
    {children}
  </div>
);

const group = (s: string) => {
  const [a, b] = s.replace(/[^\d.]/g, '').split('.');
  const n = a.replace(/^0+(?=\d)/, '').slice(0, 9);
  return (n ? Number(n).toLocaleString('en-IN') : '') + (b !== undefined ? `.${b.slice(0, 2)}` : '');
};
export const MoneyInput = ({ value, onChange, placeholder = '0.00', ...p }: { value: string; onChange: (v: string) => void; placeholder?: string; icon?: ReactNode; className?: string; disabled?: boolean; 'aria-label'?: string }) => <Input inputMode="decimal" autoComplete="off" placeholder={placeholder} value={value} onChange={(e) => onChange(group(e.target.value))} {...p} />;
export const asMoney = (n: number | null | undefined) => (n === null || n === undefined ? '' : Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 }));

export const MonthGrid = ({ value, onPick, max }: { value?: string; onPick: (d: string) => void; max?: string }) => {
  const [month, setMonth] = useState((value || today()).slice(0, 7));
  const [y, m] = month.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const move = (n: number) => setMonth(new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7));
  return (
    <div className="w-64">
      <div className="mb-2 flex items-center justify-between">
        <button type="button" aria-label="Previous month" onClick={() => move(-1)} className="rounded-md p-1.5 hover:bg-band"><ChevronLeft className="size-4" /></button>
        <b className="text-[0.95rem]">{first.toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</b>
        <button type="button" aria-label="Next month" onClick={() => move(1)} className="rounded-md p-1.5 hover:bg-band"><ChevronRight className="size-4" /></button>
      </div>
      <div className="grid grid-cols-7 text-center text-[0.85rem]">
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <span key={i} className="py-1 font-semibold text-slate">{d}</span>)}
        {Array.from({ length: first.getUTCDay() }, (_, i) => <span key={`x${i}`} />)}
        {Array.from({ length: days }, (_, i) => {
          const d = `${month}-${String(i + 1).padStart(2, '0')}`;
          return <button key={d} type="button" disabled={Boolean(max && d > max)} onClick={() => onPick(d)} className={cn('m-0.5 rounded-md py-1.5 hover:bg-aqua-pale disabled:opacity-30', d === value ? 'btn-green font-bold text-white' : d === today() && 'ring-1 ring-aqua')}>{i + 1}</button>;
        })}
      </div>
    </div>
  );
};
export const DatePicker = ({ value, onChange, future, className, label = 'Date' }: { value: string; onChange: (d: string) => void; future?: boolean; className?: string; label?: string }) => {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen} trigger={<button type="button" aria-label={`${label}: ${date(value)}`} className={cn(fieldBox, 'flex items-center gap-3 px-3 text-left', className)}><Calendar className="size-[1.2rem] text-ocean-3" />{value ? date(value) : <span className="text-slate">Choose a date</span>}</button>}>
      <MonthGrid value={value} max={future ? undefined : today()} onPick={(d) => { onChange(d); setOpen(false); }} />
    </Popover>
  );
};

export const PeriodPicker = ({ value, onChange, split }: { value: Period; onChange: (p: Period) => void; split?: boolean }) => {
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(value.from);
  const [to, setTo] = useState(value.to);
  return (
    <Popover align="end" open={open} onOpenChange={(o) => { setOpen(o); if (o) { setFrom(value.key === 'all' ? today() : value.from); setTo(value.to); } }} className="w-72"
      trigger={
        <button type="button" className="flex h-11 items-center gap-3 rounded-lg border border-white bg-card px-4 text-[1rem] text-navy shadow-card whitespace-nowrap max-sm:gap-2 max-sm:px-3 max-sm:text-[0.88rem]">
          <CalendarDays className="size-5" />
          {split ? <><span className="flex items-center gap-2 font-medium">{periodName(value)} <ChevronDown className="size-4" /></span><span className="pl-2 text-ink">{periodRange(value, true)}</span></> : <><span>{periodName(value)} ({periodRange(value)})</span><ChevronDown className="size-4" /></>}
        </button>
      }>
      <div className="grid grid-cols-2 gap-1">
        {PERIODS.map(([k, l]) => <button key={k} type="button" onClick={() => { onChange(makePeriod(k)); setOpen(false); }} className={cn('rounded-md px-3 py-2 text-left text-[0.92rem] hover:bg-aqua-pale', value.key === k && 'bg-aqua-soft font-semibold')}>{l}</button>)}
      </div>
      <div className="mt-3 space-y-2 border-t border-line pt-3">
        <p className="text-[0.9rem] font-semibold">Custom range</p>
        <DatePicker label="From" value={from} onChange={setFrom} />
        <DatePicker label="To" value={to} onChange={setTo} />
        <Button className="w-full" onClick={() => { onChange({ key: 'custom', from: from < to ? from : to, to: from < to ? to : from }); setOpen(false); }}>Apply range</Button>
      </div>
    </Popover>
  );
};

/** Filter by branch. Branch admins see their own branch, fixed. */
export const ScopeSelect = ({ className }: { className?: string }) => {
  const { scope, setScope, isOwner } = useApp();
  const { mine } = useBranches();
  const options = [...(isOwner ? [{ value: 'all', label: 'All Branches' }] : []), ...mine.map((b) => ({ value: String(b.id), label: `${b.name} Branch` }))];
  return <Select aria-label="Branch" disabled={!isOwner} value={scope === null ? 'all' : String(scope)} onChange={(v) => setScope(v === 'all' ? null : Number(v))} options={options} icon={<MapPin />} className={className} />;
};
export const BranchSelect = ({ value, onChange, disabled, exclude, icon }: { value: string; onChange: (v: string) => void; disabled?: boolean; exclude?: string; icon?: ReactNode }) => {
  const { branches, mine } = useBranches();
  const list = exclude !== undefined ? branches.filter((b) => b.active && String(b.id) !== exclude) : disabled ? branches : mine;
  return <Select aria-label="Branch" value={value} onChange={onChange} disabled={disabled || (exclude === undefined && mine.length < 2)} placeholder="Select branch" options={list.map((b) => ({ value: String(b.id), label: `${b.name} Branch` }))} icon={icon ?? <MapPin />} />;
};
/** The branch new records go to when nothing else is chosen. */
export const useDefaultBranch = () => {
  const { scope } = useApp();
  const { mine } = useBranches();
  return String(scope ?? mine[0]?.id ?? '');
};

export const matches = (q: string, ...fields: (string | number | null | undefined)[]) => {
  const key = (s: string) => s.toLowerCase().replace(/[\s\-.]/g, '');
  return !q.trim() || fields.some((f) => f && key(String(f)).includes(key(q)));
};
export const bikeMatches = (b: Bike, q: string) => matches(q, bikeName(b), b.registration_no, b.engine_no, b.chassis_no, b.stock_id);

export const BikeSelect = ({ bikes, value, onChange, empty = 'No matching motorcycle' }: { bikes: Bike[]; value: number | null; onChange: (b: Bike) => void; empty?: string }) => {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const sel = bikes.find((b) => b.id === value);
  const list = bikes.filter((b) => bikeMatches(b, q)).slice(0, 60);
  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); setQ(''); }} className="w-80 max-w-[calc(100vw-1.5rem)] p-2"
      trigger={
        <button type="button" aria-label="Select bike" className={cn(fieldBox, 'flex h-[2.9rem] items-center gap-3 px-3 text-left max-lg:h-14')}>
          {sel ? <span className="min-w-0 flex-1"><BikeSmall bike={sel} /></span> : <span className="flex-1 text-[#42587c]">Select a bike</span>}
          <ChevronDown className="size-[1.2rem]" />
        </button>
      }>
      <Input autoFocus icon={<Search />} placeholder="Model, reg. no. or stock ID" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="thin-scroll mt-2 max-h-64 overflow-y-auto">
        {list.map((b) => <button key={b.id} type="button" onClick={() => { onChange(b); setOpen(false); }} className={cn('block w-full rounded-md px-2 py-1.5 text-left hover:bg-aqua-pale', b.id === value && 'bg-aqua-pale')}><BikeSmall bike={b} /></button>)}
        {!list.length && <p className="p-4 text-center text-slate">{empty}</p>}
      </div>
    </Popover>
  );
};
const BikeSmall = ({ bike }: { bike: Bike }) => <span className="flex items-center gap-3 text-[0.96rem] leading-tight"><BikeThumb path={bike.photo_path} className="h-9 w-14" /><span className="min-w-0"><b className="block truncate font-semibold">{bikeName(bike)}</b><span className="block truncate text-navy">Reg: {bike.registration_no}</span></span></span>;

export const SearchBox = ({ value, onChange, placeholder, className }: { value: string; onChange: (v: string) => void; placeholder: string; className?: string }) => <Input icon={<Search className="text-ink!" />} type="search" aria-label={placeholder} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} className={cn('border-white bg-card shadow-soft', className)} />;

/** Upload one receipt or bill. */
export const ReceiptInput = ({ path, name, branch, onChange, compact }: { path: string; name: string; branch: string | number; onChange: (path: string, name: string) => void; compact?: boolean }) => {
  const [busy, setBusy] = useState(false);
  const choose = async () => {
    const [f] = await pickFiles(IMAGES_PDF, false);
    if (!f) return;
    setBusy(true);
    const up = await uploadFile(f, `${branch}/receipts`);
    setBusy(false);
    if (up) onChange(up.path, up.name);
  };
  return (
    <div className="flex gap-3">
      <span className={cn(fieldBox, 'flex min-w-0 flex-1 items-center gap-2 px-3', !path && 'text-[#5b6f8f]')}>
        <FileText className="size-[1.15rem] shrink-0 text-ocean-3" />
        {path ? <button type="button" onClick={() => openFile(path)} className="min-w-0 flex-1 truncate text-left hover:underline">{name || 'Receipt'}</button> : <span className="flex-1 truncate">No file</span>}
        {path && <button type="button" aria-label="Remove file" onClick={() => onChange('', '')} className="text-lg leading-none">×</button>}
      </span>
      <Button variant="outline" busy={busy} onClick={choose}><Upload className="size-[1.15rem]" />{compact ? 'Upload' : 'Upload Bill'}</Button>
    </div>
  );
};

export const ExportButton = ({ sheets, name }: { sheets: () => Sheet[]; name?: string }) => (
  <Menu trigger={<Button variant="white" className="h-11"><Download className="size-5" /> Export</Button>}>
    <MenuItem onSelect={() => runExport('pdf', sheets(), name)}><FileText /> PDF document</MenuItem>
    <MenuItem onSelect={() => runExport('excel', sheets(), name)}><FileSpreadsheet /> Excel spreadsheet</MenuItem>
  </Menu>
);
export const AddButton = ({ children, onClick, to }: { children: ReactNode; onClick?: () => void; to?: string }) => {
  const inner = <><Plus className="size-5" />{children}</>;
  return to ? <Link to={to} className="btn-green inline-flex h-12 items-center gap-2.5 rounded-lg px-6 text-[1.08rem] font-semibold text-white shadow-[0_3px_8px_rgb(1_120_85/0.35)] hover:brightness-105">{inner}</Link> : <Button size="lg" onClick={onClick}>{inner}</Button>;
};

// ---------------------------------------------------------------- ask before doing
type Ask = { title: string; body?: ReactNode; action: string; reason?: string; danger?: boolean };
const AskCtx = createContext<(a: Ask) => Promise<string | null>>(async () => null);
/** `await ask({...})` gives the reason typed (or 'yes'), or null when cancelled. */
export const useAsk = () => useContext(AskCtx);
export function AskProvider({ children }: { children: ReactNode }) {
  const [a, setA] = useState<Ask | null>(null);
  const [reason, setReason] = useState('');
  const done = useRef<(v: string | null) => void>(() => {});
  const ask = useMemo(() => (x: Ask) => new Promise<string | null>((r) => { done.current = r; setReason(''); setA(x); }), []);
  const close = (v: string | null) => { setA(null); done.current(v); };
  return (
    <AskCtx.Provider value={ask}>
      {children}
      <Dialog open={Boolean(a)} onClose={() => close(null)} title={a?.title}>
        <form onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); close(a?.reason ? reason.trim() : 'yes'); }}>
          {a?.body && <p className="mb-4 text-slate">{a.body}</p>}
          {a?.reason && <Field label={a.reason} required><Textarea autoFocus required value={reason} onChange={(e) => setReason(e.target.value)} /></Field>}
          <div className="mt-5 flex justify-end gap-3">
            <Button variant="line" onClick={() => close(null)}>Keep as is</Button>
            <Button type="submit" variant={a?.danger ? 'danger' : 'green'} disabled={Boolean(a?.reason && !reason.trim())}>{a?.action}</Button>
          </div>
        </form>
      </Dialog>
    </AskCtx.Provider>
  );
}

export const Segmented = ({ tabs, value, onChange, className }: { tabs: { key: string; label: ReactNode }[]; value: string; onChange: (k: string) => void; className?: string }) => (
  <div role="tablist" className={cn('thin-scroll flex overflow-x-auto rounded-xl border border-white bg-card shadow-card', className)}>
    {tabs.map((t) => <button key={t.key} type="button" role="tab" aria-selected={t.key === value} onClick={() => onChange(t.key)} className={cn('flex flex-1 items-center justify-center gap-2.5 rounded-lg px-4 py-2 text-[1.02rem] whitespace-nowrap [&_svg]:size-[1.3rem]', t.key === value ? 'btn-green font-semibold text-white' : 'text-navy hover:bg-band')}>{t.label}</button>)}
  </div>
);

export function useDebounced<T>(v: T, ms = 150) {
  const [d, set] = useState(v);
  useEffect(() => { const t = setTimeout(() => set(v), ms); return () => clearTimeout(t); }, [v, ms]);
  return d;
}
export { isoDay };
