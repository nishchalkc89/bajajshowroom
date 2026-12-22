import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Archive, ArchiveRestore, ArrowRight, Boxes, Coins, Download, Eye, FileText, IdCard, IndianRupee, MapPin, MoreHorizontal, Motorbike, Pencil, Phone, User, UsersRound } from 'lucide-react';
import { Button, Checkbox, Dialog, Input, Menu, MenuItem, Textarea } from '@/components/ui';
import { AddButton, Avatar, BranchChip, BranchSelect, Chip, Empty, Field, Grid, matches, PageHead, Pager, Panel, Pick, ScopeSelect, SearchBox, Segmented, Stat, Table, useDefaultBranch, usePaged } from '@/components/shared';
import { Donut, Dot, MonthBars } from '@/components/charts';
import { DOC_KINDS, Schedule } from '@/components/records';
import { late as isLate, useDues } from '@/lib/dues';
import { bikeName, live, useAction, useBranches, useRows, type Bike, type Person } from '@/lib/data';
import { openFile, pickFiles } from '@/lib/files';
import { lastMonths } from '@/lib/period';
import { date, initials, monthName, npr, num, pct, sum } from '@/lib/format';
import { cn } from '@/lib/utils';

function PersonDialog({ person, seller, onClose }: { person?: Person; seller: boolean; onClose: (id?: number) => void }) {
  const def = useDefaultBranch();
  const [f, setF] = useState({ name: person?.name || '', phone: person?.phone || '', address: person?.address || '', citizenship_no: person?.citizenship_no || '', note: person?.note || '', is_seller: person?.is_seller ?? seller, is_buyer: person?.is_buyer ?? !seller, branch_id: String(person?.branch_id ?? def) });
  const [act, busy] = useAction();
  return (
    <Dialog open onClose={() => onClose()} title={person ? 'Edit contact' : 'Add new contact'}>
      <form onSubmit={async (e) => { e.preventDefault(); const r = await act<{ id: number }>('ml_save_person', { ...f, id: person?.id }, 'Contact saved'); if (r) onClose(r.id); }}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full Name" required><Input required icon={<User />} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="Mobile Number" required><Input required icon={<Phone />} inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
          <Field label="Address"><Input icon={<MapPin />} value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field>
          <Field label="Citizenship No."><Input icon={<IdCard />} value={f.citizenship_no} onChange={(e) => setF({ ...f, citizenship_no: e.target.value })} /></Field>
          <Pick label="Branch" required><BranchSelect disabled={Boolean(person)} value={f.branch_id} onChange={(branch_id) => setF({ ...f, branch_id })} /></Pick>
          <Pick label="Contact is a" required><div className="flex h-10 items-center gap-6"><Checkbox checked={f.is_seller} onChange={(is_seller) => setF({ ...f, is_seller })}>Seller</Checkbox><Checkbox checked={f.is_buyer} onChange={(is_buyer) => setF({ ...f, is_buyer })}>Buyer</Checkbox></div></Pick>
          <Field label="Notes" className="sm:col-span-2"><Textarea value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
        </div>
        <div className="mt-5 flex justify-end gap-3"><Button variant="line" onClick={() => onClose()}>Cancel</Button><Button type="submit" busy={busy}>Save contact</Button></div>
      </form>
    </Dialog>
  );
}

function ImportDialog({ onClose }: { onClose: () => void }) {
  const def = useDefaultBranch();
  const [branch, setBranch] = useState(def);
  const [errors, setErrors] = useState<{ row: number; error: string }[]>([]);
  const [act, busy] = useAction();
  const choose = async () => {
    const [file] = await pickFiles('.xlsx', false);
    if (!file) return;
    let rows: Record<string, string>[];
    try {
      const { readSheet } = await import('read-excel-file/browser') as any;
      const data: unknown[][] = await readSheet(file);
      const head = (data[0] || []).map((h) => String(h ?? '').toLowerCase());
      const col = (...keys: string[]) => head.findIndex((h) => keys.some((k) => h.includes(k)));
      const at = { name: col('name'), phone: col('phone', 'mobile', 'contact'), address: col('address'), citizenship_no: col('citizen'), type: col('type') };
      if (at.name < 0 || at.phone < 0) return void toast.error('The first row needs the headings Name and Phone.');
      rows = data.slice(1).filter((r) => r.some((c) => c !== null)).map((r) => Object.fromEntries(Object.entries(at).filter(([, i]) => i >= 0).map(([k, i]) => [k, String(r[i] ?? '')])));
    } catch (e) { console.error(e); return void toast.error('That file could not be read. Save it as .xlsx and try again.'); }
    const r = await act<{ imported: number; errors: { row: number; error: string }[] }>('ml_import_people', { branch_id: branch, rows });
    if (!r) return;
    toast.success(`${r.imported} contacts imported`);
    if (r.errors.length) setErrors(r.errors); else onClose();
  };
  return (
    <Dialog open onClose={onClose} title="Import contacts" sub="Choose an Excel file (.xlsx). The first row holds the headings: Name, Phone, Address, Citizenship No, Type (Seller or Buyer).">
      <Pick label="Import into branch" required><BranchSelect value={branch} onChange={setBranch} /></Pick>
      {errors.length > 0 && <div className="mt-4 max-h-48 overflow-y-auto rounded-lg bg-amber-soft p-3"><b>{errors.length} rows were skipped</b>{errors.map((e) => <p key={e.row}>Row {e.row + 1}: {e.error}</p>)}</div>}
      <div className="mt-5 flex justify-end gap-3"><Button variant="line" onClick={onClose}>Close</Button><Button busy={busy} onClick={choose}><Download className="size-5" /> Choose file</Button></div>
    </Dialog>
  );
}

const Mini = ({ icon, value, label, tone }: { icon: React.ReactNode; value: string | number; label: string; tone: string }) => <div className={cn('flex min-w-0 items-center gap-2.5 rounded-lg px-2.5 py-2.5', tone)}><span className="grid size-11 shrink-0 place-items-center rounded-full bg-white/60 text-ocean-3 [&_svg]:size-6">{icon}</span><span className="min-w-0"><b className="block truncate text-[1rem] leading-tight">{value}</b><span className="text-[0.86rem] whitespace-nowrap text-navy">{label}</span></span></div>;

export default function Contacts() {
  const [params, setParams] = useSearchParams();
  const { inScope } = useBranches();
  const all = useRows('people').filter((p) => inScope(p.branch_id));
  const bikes = useRows('bike_overview');
  const docs = useRows('bike_documents');
  const buys = live(useRows('purchase_payments'));
  const gets = live(useRows('sale_payments'));
  const [tab, setTab] = useState<'sellers' | 'buyers' | 'archived'>((params.get('tab') as 'sellers') || 'sellers');
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<number | null>(Number(params.get('id')) || null);
  const [inner, setInner] = useState(params.get('inner') || 'history');
  const dues = useDues();
  const [full, setFull] = useState(false);
  const [dialog, setDialog] = useState<'add' | 'edit' | 'import' | null>(null);
  const [act] = useAction();
  useEffect(() => { const id = Number(params.get('id')); if (id) { setPicked(id); setTab((params.get('tab') as 'sellers') || 'sellers'); setInner(params.get('inner') || 'history'); setParams({}, { replace: true }); } }, [params, setParams]);

  const active = all.filter((p) => !p.archived_at);
  const sellers = active.filter((p) => p.is_seller);
  const buyers = active.filter((p) => p.is_buyer);
  const buying = tab === 'buyers';
  const deals = (p: Person, asBuyer = buying) => bikes.filter((b) => (asBuyer ? b.buyer_id === p.id : b.seller_id === p.id));
  const worth = (rows: Bike[], asBuyer = buying) => sum(rows, (b) => (asBuyer ? b.final_price : b.purchase_price));
  const base = tab === 'sellers' ? sellers : tab === 'buyers' ? buyers : all.filter((p) => p.archived_at);
  const rows = base.filter((p) => matches(q, p.name, p.phone, p.citizenship_no)).map((p) => { const d = tab === 'archived' ? [...deals(p, false), ...deals(p, true)] : deals(p); return { p, n: d.length, total: worth(d) }; }).sort((a, b) => b.total - a.total || a.p.name.localeCompare(b.p.name));
  const page = usePaged(rows, 5);
  const person = all.find((p) => p.id === picked) ?? rows[0]?.p;
  const asBuyer = person ? (buying ? person.is_buyer : !person.is_seller) : false;
  const mine = person ? deals(person, asBuyer).sort((a, b) => (asBuyer ? b.sale_date!.localeCompare(a.sale_date!) : b.purchase_date.localeCompare(a.purchase_date))) : [];
  const value = worth(mine, asBuyer);
  const pays: (typeof buys[number] | typeof gets[number])[] = asBuyer ? gets.filter((x) => mine.some((b) => b.sale_id === x.sale_id)) : buys.filter((x) => mine.some((b) => b.purchase_id === x.purchase_id));
  const files = docs.filter((d) => !d.archived_at && d.kind !== 'photo' && mine.some((b) => b.id === d.cycle_id));
  const boughtHere = bikes.filter((b) => inScope(b.purchase_branch_id));
  const soldHere = bikes.filter((b) => b.sale_id && inScope(b.sale_branch_id));
  const trend = lastMonths(6).map((m) => ({ label: monthName(m), full: `${monthName(m)} ${m.slice(0, 4)}`, value: buying ? sum(soldHere.filter((b) => b.sale_date!.startsWith(m)), (b) => b.final_price) : sum(boughtHere.filter((b) => b.purchase_date.startsWith(m)), (b) => b.purchase_price) }));
  const parts = sellers.length + buyers.length;
  const owing = person ? dues.filter((d) => d.who?.id === person.id) : [];

  return (
    <>
      <PageHead crumbs={[['Sellers & Buyers']]} title="Sellers & Buyers Management" sub="Manage all sellers (from whom bikes are purchased) and buyers (to whom bikes are sold)." actions={<><Button variant="white" size="lg" onClick={() => setDialog('import')}><Download className="size-5" /> Import</Button><AddButton onClick={() => setDialog('add')}>Add New Contact</AddButton></>} />
      <Grid cols="sm:grid-cols-2 lg:grid-cols-[1fr_1.05fr_1.1fr_1.36fr_1.3fr] lg:[&_section]:gap-2.5 lg:[&_section]:px-3 lg:[&_p]:text-[0.95rem] lg:[&_p:first-child]:text-[1.35rem]">
        <Stat icon={<UsersRound />} value={active.length} label="Total Contacts" /><Stat icon={<User />} tone="mint" value={sellers.length} label={<>Sellers<span className="block text-[0.86rem] whitespace-nowrap">(Bike Suppliers)</span></>} /><Stat icon={<User />} value={buyers.length} label={<>Buyers<span className="block text-[0.86rem] whitespace-nowrap">(Bike Customers)</span></>} />
        <Stat icon={<IndianRupee />} tone="mint" value={npr(sum(boughtHere, (b) => b.purchase_price))} label="Total Purchase from Sellers" /><Stat icon={<Coins />} value={npr(sum(soldHere, (b) => b.final_price))} label="Total Sales to Buyers" />
      </Grid>
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
        <Segmented className="p-0.5 sm:min-w-[22rem]" value={tab} onChange={(k) => { setTab(k as 'sellers'); setPicked(null); page.setPage(1); setFull(false); }} tabs={[{ key: 'sellers', label: `Sellers (${sellers.length})` }, { key: 'buyers', label: `Buyers (${buyers.length})` }, ...(all.length > active.length ? [{ key: 'archived', label: 'Archived' }] : [])]} />
        <div className="flex flex-wrap gap-4 max-sm:w-full"><SearchBox className="h-11 w-[26rem] max-sm:w-full" value={q} onChange={(v) => { setQ(v); page.setPage(1); }} placeholder={`Search ${buying ? 'buyer' : 'seller'} by name, phone or citizenship...`} /><ScopeSelect className="h-11 w-52 border-white bg-card shadow-soft max-sm:w-full" /></div>
      </div>
      <div className="grid items-start gap-3.5 lg:grid-cols-[1.12fr_1fr]">
        <div className="min-w-0 space-y-3.5">
          <Panel icon={<UsersRound />} title={tab === 'archived' ? 'Archived Contacts' : buying ? 'Buyers List' : 'Sellers List'} body="px-3 pt-0 pb-3">
            <Table min="42rem" head={<><th>#</th><th>{buying ? 'Buyer' : 'Seller'} Name</th><th>Contact Number</th><th className="text-right!">{buying ? 'Total Sales' : 'Total Purchase'} (NPR)</th><th className="text-center!">Bikes</th><th className="text-center!">Status</th><th /></>}>
              {page.rows.map(({ p, n, total }, i) => (
                <tr key={p.id} onClick={() => { setPicked(p.id); setFull(false); }} className={cn('cursor-pointer [&>td]:py-2.5!', p.id === person?.id && 'bg-[#e6f1fc]')}>
                  <td className="font-semibold">{page.start + i + 1}</td><td><button type="button" className={cn('text-left', p.id === person?.id && 'font-bold')}>{p.name}</button></td><td><span className="flex items-center gap-3"><Phone className="size-5 shrink-0 text-ocean-3" />{p.phone}</span></td><td className="pr-8! text-right font-bold">{num(total)}</td><td className="text-center">{n}</td><td className="text-center"><Chip tone={p.archived_at ? 'grey' : 'mint'}>{p.archived_at ? 'Archived' : 'Active'}</Chip></td>
                  <td onClick={(e) => e.stopPropagation()}><Menu trigger={<button type="button" aria-label={`Actions for ${p.name}`} className="p-1"><MoreHorizontal className="size-5" /></button>}><MenuItem onSelect={() => setPicked(p.id)}><Eye /> View details</MenuItem><MenuItem onSelect={() => { setPicked(p.id); setDialog('edit'); }}><Pencil /> Edit</MenuItem><MenuItem danger={!p.archived_at} onSelect={() => act('ml_archive_person', { id: p.id, archive: !p.archived_at }, p.archived_at ? 'Contact restored' : 'Contact archived')}>{p.archived_at ? <><ArchiveRestore /> Restore</> : <><Archive /> Archive</>}</MenuItem></Menu></td>
                </tr>
              ))}
              {!rows.length && <Empty span={7}>No contacts found.</Empty>}
            </Table>
            <Pager p={page} noun={tab === 'archived' ? 'contacts' : tab} />
          </Panel>
          <div className="grid gap-4 sm:grid-cols-[1fr_1.08fr]">
            <Panel icon={<Boxes />} title="Contact Insights" body="flex items-center gap-2.5 px-3 py-6"><Donut className="w-[8rem]" data={[{ name: 'Sellers', value: sellers.length, color: '#27cf97' }, { name: 'Buyers', value: buyers.length, color: '#6dbef8' }]} center={<><b className="text-[1.3rem]">{active.length}</b><span className="text-[0.76rem]">Total Contacts</span></>} /><ul className="min-w-0 flex-1 text-[0.86rem]">{([['Sellers', sellers.length, '#27cf97'], ['Buyers', buyers.length, '#6dbef8']] as const).map(([l, v, c]) => <li key={l} className="flex items-center gap-1.5 border-b border-line py-2 last:border-0"><Dot square color={c} /><span className="flex-1 whitespace-nowrap">{l} ({pct(parts ? (v / parts) * 100 : 0)})</span><b>{v}</b></li>)}</ul></Panel>
            <Panel icon={<Boxes />} title={<span className="text-[1.12rem]">Monthly Transaction with {buying ? 'Buyers' : 'Sellers'}</span>} body="h-[13.2rem] flex-none px-4 pt-1"><MonthBars data={trend} name={buying ? 'Sales' : 'Purchases'} /></Panel>
          </div>
        </div>
        <Panel icon={<User />} title="Contact Details" action={person && <Button size="sm" variant="outline" className="h-9 bg-card" onClick={() => setDialog('edit')}><Pencil className="size-[1.1rem]" /> Edit</Button>} body="px-3.5 pt-2.5">
          {!person ? <Empty>Select a contact to see the details.</Empty> : (
            <>
              <div className="mb-3 flex items-start gap-5 px-3"><Avatar name={initials(person.name).split('').join(' ')} className="size-[4.4rem] text-[1.7rem]" /><div className="space-y-1 text-[0.97rem]"><p className="flex flex-wrap items-center gap-3"><b className="text-[1.28rem]">{person.name}</b>{person.is_seller && <Chip tone="mint">Seller</Chip>}{person.is_buyer && <Chip tone="blue">Buyer</Chip>}</p><p className="flex items-center gap-3"><Phone className="size-[1.15rem]" /><a href={`tel:${person.phone}`}>{person.phone}</a></p><p className="flex items-center gap-3"><MapPin className="size-[1.15rem]" />{person.address || 'No address'}</p><p className="flex items-center gap-3"><IdCard className="size-[1.15rem]" />Citizenship No.: {person.citizenship_no || '—'}</p></div></div>
              <div className="mb-4 grid gap-2 sm:grid-cols-[0.85fr_1fr_1fr]"><Mini icon={<Motorbike />} value={mine.length} label={asBuyer ? 'Bikes Bought' : 'Bikes Supplied'} tone="bg-[#d3f8e6]" /><Mini icon={<Coins />} value={npr(value)} label={asBuyer ? 'Total Sales' : 'Total Purchase'} tone="bg-[#dcebfb]" /><Mini icon={<IndianRupee />} value={npr(mine.length ? Math.round(value / mine.length) : 0)} label="Avg. Price per Bike" tone="bg-[#e6f1fb]" /></div>
              <Segmented className="mb-2 shadow-none" value={inner} onChange={setInner} tabs={[{ key: 'history', label: `${asBuyer ? 'Sales' : 'Purchase'} History (${mine.length})` }, { key: 'payments', label: 'Payments' }, { key: 'dues', label: `Dues & EMI${owing.length ? ` (${owing.length})` : ''}` }, { key: 'documents', label: 'Documents' }, { key: 'notes', label: 'Notes' }]} />
              {inner === 'history' && <>
                <Table min="32rem" head={<><th>#</th><th>Bike (Reg. No.)</th><th>{asBuyer ? 'Sale' : 'Purchase'} Date</th><th className="text-right!">{asBuyer ? 'Final' : 'Purchase'} Price (NPR)</th><th className="text-center!">Branch</th></>}>{(full ? mine : mine.slice(0, 5)).map((b, i) => <tr key={b.id}><td className="font-bold">{i + 1}</td><td><Link to={`/bikes/${b.id}`} className="block leading-tight hover:underline"><b className="font-semibold">{bikeName(b)}</b><span className="block">({b.registration_no})</span></Link></td><td className="whitespace-nowrap">{date(asBuyer ? b.sale_date : b.purchase_date)}</td><td className="pr-6! text-right font-bold">{num(asBuyer ? b.final_price : b.purchase_price)}</td><td className="text-center"><BranchChip id={asBuyer ? b.sale_branch_id : b.purchase_branch_id} /></td></tr>)}{!mine.length && <Empty span={5}>No bikes yet.</Empty>}</Table>
                {mine.length > 5 && <div className="mt-4 text-right"><Button variant="white" onClick={() => setFull(!full)}>{full ? 'Show fewer' : `View All ${asBuyer ? 'Sales' : 'Purchase'} History`} <ArrowRight className="size-5" /></Button></div>}
              </>}
              {inner === 'payments' && <Table dense min="26rem" head={<><th>Date</th><th>Amount (NPR)</th><th>Method</th><th>Note</th></>}>{[...pays].sort((a, b) => b.paid_on.localeCompare(a.paid_on)).map((x) => <tr key={x.id}><td>{date(x.paid_on)}</td><td className="font-bold">{num(x.amount)}</td><td>{x.method}</td><td>{x.note || '—'}</td></tr>)}{!pays.length ? <Empty span={4}>No payments yet.</Empty> : <tr className="bg-aqua-pale font-bold"><td>Balance</td><td colSpan={3}>{npr(value - sum(pays, (x) => x.amount))} {asBuyer ? 'to collect' : 'to pay'}</td></tr>}</Table>}
              {inner === 'documents' && (files.length ? files.map((d) => <button key={d.id} type="button" onClick={() => openFile(d.path)} className="flex w-full items-center gap-3 border-b border-line px-2 py-2.5 text-left last:border-0 hover:underline"><FileText className="size-5 text-ocean-3" /><span className="flex-1 truncate">{d.name}</span><Chip tone="blue">{DOC_KINDS.find((k) => k[0] === d.kind)?.[1]}</Chip></button>) : <Empty>No documents. Files are added on each motorcycle.</Empty>)}
              {inner === 'dues' && (owing.length ? <div className="space-y-3 py-1">{owing.map((d) => (
                <div key={d.key} className="rounded-lg border border-line bg-white p-3">
                  <div className="mb-2 flex flex-wrap items-start justify-between gap-2"><div><b>{d.title}</b><span className="block text-[0.86rem] text-slate">{d.ref}{d.bike && ` · ${d.bike.registration_no}`} · {d.kind === 'buyer' ? 'owes you' : 'you owe'}</span></div><Link to={d.link} className="text-[0.88rem] font-semibold text-ocean-3 hover:underline">Open bike →</Link></div>
                  <div className="mb-2 grid grid-cols-3 gap-2 text-center text-[0.9rem]"><span className="rounded bg-[#dcebfb] py-1">Total<b className="block">{npr(d.total)}</b></span><span className="rounded bg-[#d3f8e6] py-1">Paid<b className="block">{npr(d.paid)}</b></span><span className="rounded bg-[#fff0d6] py-1">Remaining<b className="block">{npr(d.left)}</b></span></div>
                  {d.plan ? <Schedule plan={d.plan} compact /> : <p className="text-[0.93rem]">{d.next ? <>Next payment <b className={cn(isLate(d) && 'text-danger')}>{npr(d.nextAmount)} on {date(d.next)}{isLate(d) && ' (overdue)'}</b></> : 'No date set for the next payment.'}</p>}
                </div>
              ))}<Link to="/dues" className="inline-block text-[0.9rem] font-semibold text-ocean-3 hover:underline">All dues →</Link></div> : <p className="p-3 text-slate">Nothing is owed {asBuyer ? 'by this buyer' : 'to this seller'}.</p>)}
              {inner === 'notes' && <p className="min-h-24 p-3 whitespace-pre-wrap">{person.note || <span className="text-slate">No notes. Use Edit to add one.</span>}</p>}
            </>
          )}
        </Panel>
      </div>
      {dialog === 'import' && <ImportDialog onClose={() => setDialog(null)} />}
      {(dialog === 'add' || dialog === 'edit') && <PersonDialog key={dialog} person={dialog === 'edit' ? person : undefined} seller={!buying} onClose={(id) => { setDialog(null); if (id) setPicked(id); }} />}
    </>
  );
}
