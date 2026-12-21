import { useState } from 'react';
import { Building2, History, KeyRound, Mail, Pencil, Phone, ShieldCheck, User, UserRound, UsersRound } from 'lucide-react';
import { Button, Checkbox, Dialog, Input, Select } from '@/components/ui';
import { AddButton, Avatar, BranchSelect, Chip, Empty, ExportButton, Field, matches, PageHead, Pager, Panel, PeriodPicker, Pick, SearchBox, Segmented, Table, usePaged } from '@/components/shared';
import { PasswordDialog, ProfileDialog } from '@/components/account';
import { useAction, useApp, useAudit, useBranches, useRows, type Audit, type Profile } from '@/lib/data';
import { usePeriod, within } from '@/lib/period';
import { date, dateTime, isoDay } from '@/lib/format';

function UserDialog({ user, onClose }: { user?: Profile; onClose: () => void }) {
  const { profile } = useApp();
  const [f, setF] = useState({ full_name: user?.full_name || '', username: user?.username || '', email: user?.email || '', phone: user?.phone || '', role: user?.role || 'branch_admin', branch_id: String(user?.branch_id ?? ''), password: '', active: user?.active ?? true });
  const [act, busy] = useAction();
  const self = user?.id === profile.id;
  return (
    <Dialog open wide onClose={onClose} title={user ? 'Edit user' : 'Add user'}>
      <form onSubmit={async (e) => { e.preventDefault(); if (await act('ml_save_user', { ...f, branch_id: f.role === 'owner' ? '' : f.branch_id, id: user?.id }, 'User saved')) onClose(); }}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full Name" required><Input required icon={<User />} value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} /></Field>
          <Field label="Username" required><Input required autoCapitalize="none" icon={<UserRound />} value={f.username} onChange={(e) => setF({ ...f, username: e.target.value.toLowerCase() })} placeholder="e.g. ghorahi" /></Field>
          <Field label="Email" optional><Input type="email" icon={<Mail />} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="Needed for “Forgot password”" /></Field>
          <Field label="Phone" optional><Input icon={<Phone />} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
          <Pick label="Role" required><Select disabled={self} value={f.role} onChange={(role) => setF({ ...f, role: role as 'owner' })} options={[{ value: 'branch_admin', label: 'Branch Admin' }, { value: 'owner', label: 'Owner (both branches)' }]} /></Pick>
          {f.role !== 'owner' && <Pick label="Branch" required><BranchSelect value={f.branch_id} onChange={(branch_id) => setF({ ...f, branch_id })} /></Pick>}
          <label className="block sm:col-span-2"><span className="mb-1 block text-[0.94rem] font-semibold text-navy">{user ? 'New Password (leave blank to keep the current one)' : 'Password *'}</span><Input icon={<KeyRound />} type="password" required={!user} minLength={8} autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} placeholder="At least 8 characters" /></label>
        </div>
        {user && !self && <Checkbox className="mt-4" checked={f.active} onChange={(active) => setF({ ...f, active })}>This user can sign in</Checkbox>}
        <div className="mt-5 flex justify-end gap-3"><Button variant="line" onClick={onClose}>Cancel</Button><Button type="submit" busy={busy}>Save user</Button></div>
      </form>
    </Dialog>
  );
}

const Business = () => {
  const [s] = useRows('app_settings');
  const [f, setF] = useState({ business_name: s?.business_name || '', tagline: s?.tagline || '', pan_no: s?.pan_no || '', invoice_note: s?.invoice_note || '' });
  const [act, busy] = useAction();
  return (
    <Panel icon={<Building2 />} title="Business Details" body="px-6 pt-4 pb-6">
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); void act('ml_save_settings', f, 'Business details saved'); }}>
        <Field label="Business Name" required><Input required value={f.business_name} onChange={(e) => setF({ ...f, business_name: e.target.value })} /></Field>
        <Field label="PAN / VAT No." optional><Input value={f.pan_no} onChange={(e) => setF({ ...f, pan_no: e.target.value })} /></Field>
        <Field label="Note at the bottom of invoices" className="sm:col-span-2"><Input value={f.invoice_note} onChange={(e) => setF({ ...f, invoice_note: e.target.value })} /></Field>
        <p className="text-slate sm:col-span-2">These appear on sales invoices and purchase vouchers. Each branch's address and phone are set under Branches.</p>
        <div className="sm:col-span-2"><Button type="submit" busy={busy}>Save details</Button></div>
      </form>
    </Panel>
  );
};

/** Removals are logged under the table name (bike_expenses), everything else in the singular. */
const one = (s: string) => (s === 'settings' ? s : s.replace(/s$/, ''));
const Activity = () => {
  const { names } = useApp();
  const { name, inScope } = useBranches();
  const [period, setPeriod] = usePeriod();
  const [q, setQ] = useState('');
  const [kind, setKind] = useState('all');
  const rows = useAudit().filter((a) => (a.branch_id === null || inScope(a.branch_id)) && within(isoDay(a.created_at), period) && (kind === 'all' || one(a.entity) === one(kind)) && matches(q, a.summary, names[a.actor_id || '']));
  const p = usePaged(rows, 12);
  const label = (s: string) => s.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
  const kinds = ['purchase', 'sale', 'bike', 'bike_expense', 'general_expense', 'transfer', 'contact', 'document', 'user', 'branch', 'settings'];
  return (
    <Panel icon={<History />} title="Activity Log" action={<div className="flex flex-wrap gap-3"><SearchBox value={q} onChange={setQ} placeholder="Search activity" className="w-60" /><Select aria-label="Record type" className="w-44 bg-card" value={kind} onChange={setKind} options={[{ value: 'all', label: 'All records' }, ...kinds.map((k) => ({ value: k, label: label(k) }))]} /><PeriodPicker value={period} onChange={setPeriod} /><ExportButton sheets={() => [{ title: 'Activity Log', rows, columns: [{ head: 'When', get: (a: Audit) => dateTime(a.created_at) }, { head: 'User', get: (a: Audit) => names[a.actor_id || ''] }, { head: 'Branch', get: (a: Audit) => name(a.branch_id) }, { head: 'Activity', get: (a: Audit) => a.summary }] }]} /></div>}>
      <Table dense min="48rem" head={<><th>When</th><th>User</th><th>Branch</th><th>Record</th><th>Activity</th></>}>{p.rows.map((a) => <tr key={a.id}><td className="whitespace-nowrap">{dateTime(a.created_at)}</td><td className="whitespace-nowrap">{names[a.actor_id || ''] || 'System'}</td><td>{name(a.branch_id)}</td><td><Chip tone={a.action === 'void' || a.action === 'cancel' ? 'red' : a.action === 'create' ? 'mint' : 'blue'}>{label(one(a.entity))}</Chip></td><td className="whitespace-normal!">{a.summary}</td></tr>)}{!rows.length && <Empty span={5}>No activity in this period.</Empty>}</Table>
      <Pager p={p} noun="entries" />
    </Panel>
  );
};

export default function Users() {
  const { isOwner, profile } = useApp();
  const { name } = useBranches();
  const users = useRows('profiles');
  const [tab, setTab] = useState(isOwner ? 'users' : 'account');
  const [edit, setEdit] = useState<Profile | 'new' | null>(null);
  const [mine, setMine] = useState<'profile' | 'password' | null>(null);
  const role = (u: Profile) => (u.role === 'owner' ? 'Owner' : `${name(u.branch_id)} Admin`);
  return (
    <>
      <PageHead crumbs={[['Users & Settings']]} title="Users & Settings Management" sub={isOwner ? 'Decide who can sign in, which branch they see and what is printed on your bills.' : 'Your account and the activity of your branch.'} actions={isOwner && tab === 'users' && <AddButton onClick={() => setEdit('new')}>Add User</AddButton>} />
      <Segmented className="mb-4 w-fit max-w-full p-1" value={tab} onChange={setTab} tabs={[...(isOwner ? [{ key: 'users', label: <><UsersRound /> Users</> }, { key: 'business', label: <><Building2 /> Business</> }] : []), { key: 'account', label: <><UserRound /> My Account</> }, { key: 'activity', label: <><History /> Activity Log</> }]} />
      {tab === 'users' && (
        <div className="grid items-start gap-3.5 lg:grid-cols-[1.9fr_1fr]">
          <Panel icon={<UsersRound />} title="Users"><Table min="48rem" head={<><th>Name</th><th>Username</th><th>Role</th><th>Contact</th><th>Added</th><th>Status</th><th /></>}>{users.map((u) => <tr key={u.id}><td><span className="flex items-center gap-3"><Avatar name={u.full_name} path={u.avatar_path} className="size-10" /><b className="font-semibold">{u.full_name}</b></span></td><td>{u.username}</td><td><Chip tone={u.role === 'owner' ? 'mint' : 'blue'}>{role(u)}</Chip></td><td>{u.email || u.phone || '—'}</td><td className="whitespace-nowrap">{date(u.created_at)}</td><td><Chip tone={u.active ? 'mint' : 'grey'}>{u.active ? 'Active' : 'Blocked'}</Chip></td><td className="text-right"><Button size="sm" variant="outline" onClick={() => setEdit(u)}><Pencil className="size-4" /> Edit</Button></td></tr>)}</Table></Panel>
          <Panel icon={<ShieldCheck />} title="What Each Role Can Do" body="space-y-4 px-5 pt-3 pb-5"><div><Chip tone="mint">Owner</Chip><p className="mt-1.5">Sees both branches, all reports and the full activity log. Approves transfers, manages branches and users, and can correct the costs of sold bikes.</p></div><div><Chip tone="blue">Branch Admin</Chip><p className="mt-1.5">Records purchases, repairs, prices, sales and expenses of one branch. The database does not send them anything from the other branch.</p></div></Panel>
        </div>
      )}
      {tab === 'business' && <Business />}
      {tab === 'activity' && <Activity />}
      {tab === 'account' && <Panel icon={<UserRound />} title="My Account" className="max-w-2xl" body="px-6 py-5"><div className="flex flex-wrap items-center gap-5"><Avatar name={profile.full_name} path={profile.avatar_path} className="size-20 text-2xl" /><div className="flex-1"><b className="text-[1.3rem]">{profile.full_name}</b><p>{profile.username} · {role(profile)}</p><p className="text-slate">{[profile.email, profile.phone].filter(Boolean).join(' · ')}</p></div></div><div className="mt-5 flex flex-wrap gap-3"><Button variant="outline" onClick={() => setMine('profile')}><Pencil className="size-5" /> Edit profile</Button><Button variant="line" onClick={() => setMine('password')}><KeyRound className="size-5" /> Change password</Button></div></Panel>}
      {edit && <UserDialog user={edit === 'new' ? undefined : edit} onClose={() => setEdit(null)} />}
      {mine === 'profile' && <ProfileDialog onClose={() => setMine(null)} />}
      {mine === 'password' && <PasswordDialog onClose={() => setMine(null)} />}
    </>
  );
}
