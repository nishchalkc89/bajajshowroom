import { useState } from 'react';
import { ChartNoAxesColumnIncreasing, Coins, MapPin, Motorbike, Pencil, Phone, ShoppingBag, Store, UsersRound, Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button, Checkbox, Dialog, Input } from '@/components/ui';
import { AddButton, Badge, Card, Chip, Field, Grid, PageHead, Panel, PeriodPicker, Stat, Table } from '@/components/shared';
import { useAction, useApp, useBranches, useRows, type Branch } from '@/lib/data';
import { usePeriod, within } from '@/lib/period';
import { npr, num, sum } from '@/lib/format';

function BranchDialog({ branch, onClose }: { branch?: Branch; onClose: () => void }) {
  const [f, setF] = useState({ code: branch?.code || '', name: branch?.name || '', address: branch?.address || '', phone: branch?.phone || '', active: branch?.active ?? true });
  const [act, busy] = useAction();
  return (
    <Dialog open onClose={onClose} title={branch ? `Edit ${branch.name} branch` : 'Add branch'}>
      <form onSubmit={async (e) => { e.preventDefault(); if (await act('ml_save_branch', { ...f, id: branch?.id }, 'Branch saved')) onClose(); }}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Branch Name" required><Input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="Stock ID Code" required><Input required maxLength={4} value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} placeholder="e.g. GH" /></Field>
          <Field label="Address"><Input icon={<MapPin />} value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field>
          <Field label="Phone"><Input icon={<Phone />} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        </div>
        <p className="mt-3 text-[0.92rem] text-slate">The address and phone are printed on invoices and vouchers. Stock IDs already given keep their code.</p>
        {branch && <Checkbox className="mt-4" checked={f.active} onChange={(active) => setF({ ...f, active })}>This branch is open</Checkbox>}
        <div className="mt-5 flex justify-end gap-3"><Button variant="line" onClick={onClose}>Cancel</Button><Button type="submit" busy={busy}>Save branch</Button></div>
      </form>
    </Dialog>
  );
}

export default function Branches() {
  const { isOwner, profile } = useApp();
  const { branches } = useBranches();
  const [period, setPeriod] = usePeriod();
  const bikes = useRows('bike_overview');
  const users = useRows('profiles');
  const cats = useRows('general_expense_categories');
  const general = useRows('general_expenses').filter((e) => !e.voided_at);
  const [edit, setEdit] = useState<Branch | 'new' | null>(null);
  const shown = isOwner ? branches : branches.filter((b) => b.id === profile.branch_id);
  const rows = shown.map((b) => {
    const stock = bikes.filter((x) => x.branch_id === b.id && x.status !== 'sold' && !x.archived_at);
    const sold = bikes.filter((x) => x.sale_branch_id === b.id && within(x.sale_date, period));
    const opex = sum(general.filter((e) => e.branch_id === b.id && within(e.expense_date, period) && cats.find((c) => c.id === e.category_id)?.kind !== 'withdrawal'), (e) => e.amount);
    const gross = sum(sold, (x) => x.gross_profit);
    return { b, stock, value: sum(stock, (x) => x.investment), sold, sales: sum(sold, (x) => x.final_price), gross, opex, net: sum(sold, (x) => x.net_profit) - opex, admins: users.filter((u) => u.branch_id === b.id && u.active) };
  });
  return (
    <>
      <PageHead crumbs={[['Branches']]} title="Branch Management" sub="Branch details, the people who run them and how each branch is doing." actions={<><PeriodPicker value={period} onChange={setPeriod} />{isOwner && <AddButton onClick={() => setEdit('new')}>Add Branch</AddButton>}</>} />
      <Grid cols="sm:grid-cols-2 lg:grid-cols-4"><Stat dark icon={<Store />} value={shown.filter((b) => b.active).length} label="Open Branches" /><Stat icon={<Motorbike />} tone="teal" value={sum(rows, (r) => r.stock.length)} label="Bikes in Stock" /><Stat icon={<Wallet />} value={npr(sum(rows, (r) => r.value))} label="Stock Investment" /><Stat mint icon={<ChartNoAxesColumnIncreasing />} tone="mint" value={npr(sum(rows, (r) => r.gross))} label="Gross Profit" /></Grid>
      <div className="mb-4 grid gap-4 lg:grid-cols-2">
        {rows.map((r) => (
          <Card key={r.b.id} className="p-5">
            <div className="flex items-start gap-4"><Badge tone="mint"><Store /></Badge><div className="min-w-0 flex-1"><p className="flex flex-wrap items-center gap-3"><b className="text-[1.4rem] tracking-[-0.02em]">{r.b.name} Branch</b><Chip tone={r.b.active ? 'mint' : 'grey'}>{r.b.active ? 'Open' : 'Closed'}</Chip><Chip tone="blue">{r.b.code}</Chip></p><p className="mt-1 flex items-center gap-2"><MapPin className="size-4" />{r.b.address || 'No address yet'}</p><p className="flex items-center gap-2"><Phone className="size-4" />{r.b.phone || 'No phone yet'}</p></div>{isOwner && <Button variant="outline" size="sm" onClick={() => setEdit(r.b)}><Pencil className="size-4" /> Edit</Button>}</div>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">{([[<Motorbike key="i" />, r.stock.length, 'In Stock'], [<ShoppingBag key="i" />, r.sold.length, 'Sold'], [<Coins key="i" />, npr(r.sales), 'Sales'], [<ChartNoAxesColumnIncreasing key="i" />, npr(r.gross), 'Gross Profit']] as const).map(([icon, v, l]) => <div key={l} className="rounded-lg bg-band px-3 py-2.5 [&_svg]:size-5 [&_svg]:text-ocean-3">{icon}<b className="mt-1 block text-[1.1rem] leading-tight">{v}</b><span className="text-[0.9rem] text-navy">{l}</span></div>)}</div>
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3"><UsersRound className="size-5 text-ocean-3" />{r.admins.map((u) => <Chip key={u.id} tone="grey">{u.full_name}</Chip>)}{!r.admins.length && <span className="text-slate">No admin assigned. {isOwner && <Link to="/settings" className="font-semibold text-aqua-ink underline">Add one</Link>}</span>}</div>
          </Card>
        ))}
      </div>
      <Panel icon={<ChartNoAxesColumnIncreasing />} title="Branch Comparison">
        <Table min="56rem" className="[&_td]:text-right [&_td:first-child]:text-left [&_th]:text-right! [&_th:first-child]:text-left!" head={<><th>Branch</th><th>Bikes in Stock</th><th>Stock Investment</th><th>Bikes Sold</th><th>Sales</th><th>Gross Profit</th><th>Operating Expenses</th><th>Net Profit</th></>}>{rows.map((r) => <tr key={r.b.id}><td className="font-semibold">{r.b.name}</td><td>{r.stock.length}</td><td>{num(r.value)}</td><td>{r.sold.length}</td><td>{num(r.sales)}</td><td className="font-bold text-[#0b8a3c]">{num(r.gross)}</td><td>{num(r.opex)}</td><td className={r.net < 0 ? 'font-bold text-danger' : 'font-bold'}>{num(r.net)}</td></tr>)}</Table>
      </Panel>
      {edit && <BranchDialog branch={edit === 'new' ? undefined : edit} onClose={() => setEdit(null)} />}
    </>
  );
}
