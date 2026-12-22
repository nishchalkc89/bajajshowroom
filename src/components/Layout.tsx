import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeftRight, Bell, HandCoins, ChartNoAxesColumn, ChevronDown, Coins, House, KeyRound, LogOut, MapPin, Menu as MenuIcon, Motorbike, ReceiptText, Search, Settings, ShoppingCart, Tag, UserRound, UsersRound, Wrench, X } from 'lucide-react';
import { Menu, MenuItem, Popover } from './ui';
import { Avatar, BikeThumb, bikeMatches, Logo, matches, ScopeSelect, useDebounced } from './shared';
import { rpc, supabase } from '@/lib/supabase';
import { bikeName, STATUS, useApp, useBranches, useRows, type Notice } from '@/lib/data';
import { ago } from '@/lib/format';
import { dueSummary, late as isLate, useDues } from '@/lib/dues';
import { cn } from '@/lib/utils';
import { PasswordDialog, ProfileDialog } from './account';

const NAV = [
  ['/dashboard', 'Dashboard', House], ['/bikes', 'Bikes / Inventory', Motorbike], ['/purchases', 'Purchases', ShoppingCart], ['/repairs', 'Repair & Expenses', Wrench],
  ['/prices', 'Price Management', Tag], ['/sales', 'Sales & Billing', ReceiptText], ['/dues', 'Dues & EMI', HandCoins], ['/contacts', 'Sellers & Buyers', UsersRound], ['/transfers', 'Branch Transfers', ArrowLeftRight],
  ['/general-expenses', 'General Expenses', Coins], ['/reports', 'Reports & Analytics', ChartNoAxesColumn], ['/branches', 'Branches', MapPin], ['/settings', 'Users & Settings', Settings],
] as const;

const Sidebar = ({ open, onClose }: { open: boolean; onClose: () => void }) => (
  <>
    {open && <button type="button" aria-label="Close menu" onClick={onClose} className="fixed inset-0 z-40 bg-ocean/60 lg:hidden" />}
    <aside className={cn('fixed inset-y-0 left-0 z-50 flex w-64 flex-col overflow-hidden bg-ocean text-white transition-transform lg:translate-x-0', open ? 'translate-x-0' : '-translate-x-full')}>
      <img src="/assets/sidebar-art.webp" alt="" className="absolute inset-x-0 bottom-0 w-full max-lg:opacity-35" style={{ maskImage: 'linear-gradient(transparent, #000 18%)' }} />
      <div className="relative flex justify-center pt-5 pb-5"><Link to="/dashboard" onClick={onClose}><Logo className="text-[0.98rem]" /></Link></div>
      <button type="button" aria-label="Close menu" onClick={onClose} className="absolute top-3 right-3 z-1 p-2 lg:hidden"><X className="size-5" /></button>
      <nav className="thin-scroll relative flex-1 overflow-y-auto px-[1.1rem] pb-4" aria-label="Main">
        {NAV.map(([to, label, Icon]) => (
          <NavLink key={to} to={to} onClick={onClose} className={({ isActive }) => cn('flex h-[2.56rem] items-center gap-5 rounded-lg px-4 text-[1.12rem] whitespace-nowrap max-lg:h-12', isActive ? 'pill-aqua font-semibold text-ocean' : 'text-[#eaf5f8] hover:bg-white/8')}>
            <Icon className="size-[1.65rem] shrink-0" strokeWidth={1.6} />{label}
          </NavLink>
        ))}
      </nav>
    </aside>
  </>
);

type Hit = { key: string; to: string; title: string; sub: string; photo?: string | null; bike?: boolean; owes?: string; late?: boolean };
const GlobalSearch = ({ className }: { className?: string }) => {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const term = useDebounced(q.trim());
  const ref = useRef<HTMLInputElement>(null);
  const go = useNavigate();
  const bikes = useRows('bike_overview');
  const people = useRows('people');
  const dues = useDues();
  const { name, inScope } = useBranches();
  const hits = useMemo<Hit[]>(() => {
    if (term.length < 2) return [];
    const ids = new Set(people.filter((p) => matches(term, p.name, p.phone, p.citizenship_no)).map((p) => p.id));
    return [
      ...bikes.filter((b) => inScope(b.branch_id) && (bikeMatches(b, term) || matches(term, b.invoice_no, b.voucher_no) || (b.seller_id && ids.has(b.seller_id)) || (b.buyer_id && ids.has(b.buyer_id)))).slice(-8).reverse().map((b) => ({ key: `b${b.id}`, to: `/bikes/${b.id}`, title: bikeName(b), sub: `${b.registration_no} · ${b.stock_id} · ${STATUS[b.status]} · ${name(b.branch_id)}`, photo: b.photo_path, bike: true })),
      ...people.filter((p) => ids.has(p.id) && inScope(p.branch_id)).slice(0, 5).map((p) => { const mine = dues.filter((d) => d.who?.id === p.id); const buyer = mine.some((d) => d.kind === 'buyer') || (!p.is_seller && p.is_buyer); return { key: `p${p.id}`, to: `/contacts?tab=${buyer ? 'buyers' : 'sellers'}&id=${p.id}${mine.length ? '&inner=dues' : ''}`, title: p.name, sub: `${p.is_seller ? 'Seller' : 'Buyer'} · ${p.phone} · ${name(p.branch_id)}`, owes: dueSummary(mine.filter((d) => d.kind === (buyer ? 'buyer' : 'seller'))), late: mine.some(isLate) }; }),
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [term, bikes, people, dues]);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && ref.current?.offsetParent) { e.preventDefault(); ref.current.focus(); ref.current.select(); }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);
  const choose = (h?: Hit) => { if (h) { go(h.to); setOpen(false); setQ(''); ref.current?.blur(); } };
  return (
    <div className={cn('relative', className)}>
      <label className="flex h-[2.7rem] items-center gap-3 rounded-lg border border-white bg-card px-4 shadow-card focus-within:ring-2 focus-within:ring-aqua/50">
        <Search className="size-5 shrink-0" />
        <input ref={ref} value={q} placeholder="Search by bike, registration no, engine no, chassis no, seller or buyer..." aria-label="Search everything" onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 160)}
          onChange={(e) => { setQ(e.target.value); setAt(0); setOpen(true); }}
          onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); setAt((a) => Math.min(a + 1, hits.length - 1)); } else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((a) => Math.max(a - 1, 0)); } else if (e.key === 'Enter') choose(hits[at]); else if (e.key === 'Escape') ref.current?.blur(); }}
          className="min-w-0 flex-1 truncate bg-transparent text-[0.98rem] outline-none placeholder:text-navy" />
        <kbd className="rounded-md bg-[#dcebf6] px-3 py-1 font-sans text-[0.9rem] font-bold whitespace-nowrap max-lg:hidden">Ctrl + K</kbd>
      </label>
      {open && term.length > 1 && (
        <div className="pop-in thin-scroll absolute inset-x-0 top-full z-40 mt-2 max-h-96 overflow-y-auto rounded-xl border border-line bg-white p-1.5 shadow-xl">
          {hits.map((h, i) => (
            <button key={h.key} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => choose(h)} onMouseEnter={() => setAt(i)} className={cn('flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left', i === at && 'bg-aqua-pale')}>
              {h.bike ? <BikeThumb path={h.photo} className="h-9 w-14" /> : <span className="grid h-9 w-14 place-items-center"><UserRound className="size-5 text-ocean-3" /></span>}
              <span className="min-w-0"><b className="block truncate font-semibold">{h.title}</b><span className="block truncate text-[0.88rem] text-slate">{h.sub}</span>{h.owes && <span className={cn('block truncate text-[0.86rem] font-semibold', h.late ? 'text-danger' : 'text-[#b26a00]')}>{h.owes}</span>}</span>
            </button>
          ))}
          {!hits.length && <p className="p-5 text-center text-slate">Nothing found for “{term}”.</p>}
        </div>
      )}
    </div>
  );
};

const Bells = () => {
  const qc = useQueryClient();
  const go = useNavigate();
  const [open, setOpen] = useState(false);
  const { data = [] } = useQuery({
    queryKey: ['notices'], refetchInterval: 60_000,
    queryFn: async () => ((await supabase.from('notifications').select('*').order('id', { ascending: false }).limit(30)).data || []) as Notice[],
  });
  const unread = data.filter((n) => !n.read_at).length;
  const read = async (p: object) => { await rpc('ml_read_notifications', p as any).catch(() => {}); qc.invalidateQueries({ queryKey: ['notices'] }); };
  return (
    <Popover align="end" open={open} onOpenChange={setOpen} className="w-88 max-w-[calc(100vw-1.5rem)] p-0"
      trigger={<button type="button" aria-label={unread ? `${unread} unread notifications` : 'Notifications'} className="relative rounded-lg p-2 hover:bg-white/60"><Bell className="size-[1.7rem]" strokeWidth={1.7} />{unread > 0 && <i className="absolute top-1.5 right-1.5 size-[0.72rem] rounded-full border-2 border-[#e6f1fc] bg-aqua-bright" />}</button>}>
      <div className="flex items-center justify-between border-b border-line px-4 py-3"><b>Notifications</b>{unread > 0 && <button type="button" onClick={() => read({})} className="text-[0.88rem] font-semibold text-aqua-ink hover:underline">Mark all as read</button>}</div>
      <div className="thin-scroll max-h-96 overflow-y-auto">
        {data.map((n) => (
          <button key={n.id} type="button" onClick={() => { setOpen(false); if (!n.read_at) void read({ id: n.id }); if (n.link) go(n.link); }} className="flex w-full gap-3 border-b border-line px-4 py-2.5 text-left last:border-0 hover:bg-aqua-pale">
            <i className={cn('mt-1.5 size-2.5 shrink-0 rounded-full', n.read_at ? 'bg-line' : 'bg-aqua')} />
            <span className="min-w-0"><b className="block font-semibold">{n.title}</b><span className="block text-[0.9rem] text-navy">{n.body}</span><span className="text-[0.82rem] text-slate">{ago(n.created_at)}</span></span>
          </button>
        ))}
        {!data.length && <p className="p-6 text-center text-slate">No notifications yet.</p>}
      </div>
    </Popover>
  );
};

/** Full-screen loader for start-up and sign-in. */
export const Splash = () => (
  <div className="page-bg grid min-h-dvh place-items-center" role="status" aria-label="Loading">
    <div className="flex flex-col items-center gap-5">
      <div className="load-ride"><Logo dark className="text-[1.15rem]" /></div>
      <div className="load-bar" />
      <p className="text-sm font-medium text-slate">Loading your records…</p>
    </div>
  </div>
);

/** Shimmering outline of a page while its records load. */
export const Loading = () => (
  <div className="space-y-4" role="status" aria-label="Loading">
    <div className="skeleton h-9 w-64 max-w-full" />
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-24" />)}</div>
    <div className="grid gap-3 lg:grid-cols-3"><div className="skeleton h-64 lg:col-span-2" /><div className="skeleton h-64" /></div>
    <div className="space-y-2 rounded-xl bg-white/60 p-3">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="skeleton h-10" style={{ opacity: 1 - i * 0.15 }} />)}</div>
  </div>
);

export default function Layout({ onSignOut }: { onSignOut: () => void }) {
  const { profile, isOwner } = useApp();
  const { name } = useBranches();
  const [menu, setMenu] = useState(false);
  const [dialog, setDialog] = useState<'profile' | 'password' | null>(null);
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return (
    <div className="page-bg min-h-dvh">
      <Sidebar open={menu} onClose={() => setMenu(false)} />
      <div className="lg:pl-64">
        <div className="relative z-30 flex flex-wrap items-center gap-x-4 gap-y-3 px-3 pt-3 sm:px-5 lg:flex-nowrap">
          <button type="button" aria-label="Open menu" onClick={() => setMenu(true)} className="rounded-lg bg-ocean p-2.5 text-white lg:hidden"><MenuIcon className="size-5" /></button>
          <Link to="/dashboard" className="font-brand text-xl font-bold text-ocean lg:hidden">Moto<span className="text-[#12905f]">Ledger</span></Link>
          <GlobalSearch className="w-full max-lg:order-last lg:max-w-[40.8rem]" />
          <div className="ml-auto flex items-center gap-3 lg:gap-5">
            <ScopeSelect className="h-[2.7rem] w-[12.2rem] border-white bg-card shadow-card max-lg:hidden" />
            <Bells />
            <i className="h-9 w-px bg-line max-sm:hidden" />
            <Menu trigger={
              <button type="button" aria-label="Account menu" className="flex items-center gap-3 rounded-lg text-left">
                <Avatar name={profile.full_name} path={profile.avatar_path} className="max-lg:size-10" />
                <span className="leading-tight max-md:hidden lg:min-w-28"><b className="block text-[1.02rem] font-semibold">{profile.full_name}</b><span className="text-[0.98rem] text-navy">{isOwner ? 'Owner' : `${name(profile.branch_id)} Admin`}</span></span>
                <ChevronDown className="size-5 max-md:hidden" />
              </button>
            }>
              <MenuItem onSelect={() => setDialog('profile')}><UserRound /> My profile</MenuItem>
              <MenuItem onSelect={() => setDialog('password')}><KeyRound /> Change password</MenuItem>
              <MenuItem danger onSelect={onSignOut}><LogOut /> Sign out</MenuItem>
            </Menu>
          </div>
          {isOwner && <ScopeSelect className="border-white bg-card shadow-card lg:hidden" />}
        </div>
        <main className="px-3 pt-4 pb-6 sm:px-5"><Suspense fallback={<Loading />}><Outlet /></Suspense></main>
      </div>
      {dialog === 'profile' && <ProfileDialog onClose={() => setDialog(null)} />}
      {dialog === 'password' && <PasswordDialog onClose={() => setDialog(null)} />}
    </div>
  );
}
