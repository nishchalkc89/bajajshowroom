import { Component, lazy, Suspense, useCallback, useEffect, useState, type ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { configured, rpc, supabase } from '@/lib/supabase';
import { AppProvider, prefetchAll, queryClient, type Profile } from '@/lib/data';
import Layout, { Splash } from '@/components/Layout';
import { AskProvider } from '@/components/shared';
import { Button } from '@/components/ui';
import Login, { Home, ResetPassword, type Seat } from '@/pages/Login';

const Dashboard = lazy(() => import('@/pages/Dashboard'));
const Inventory = lazy(() => import('@/pages/Inventory'));
const BikeDetails = lazy(() => import('@/pages/BikeDetails'));
const Purchases = lazy(() => import('@/pages/Purchases'));
const AddBike = lazy(() => import('@/pages/AddBike'));
const Repairs = lazy(() => import('@/pages/Repairs'));
const Prices = lazy(() => import('@/pages/Prices'));
const Sales = lazy(() => import('@/pages/Sales'));
const Contacts = lazy(() => import('@/pages/Contacts'));
const Dues = lazy(() => import('@/pages/Dues'));
const Transfers = lazy(() => import('@/pages/Transfers'));
const GeneralExpenses = lazy(() => import('@/pages/GeneralExpenses'));
const Reports = lazy(() => import('@/pages/Reports'));
const Branches = lazy(() => import('@/pages/Branches'));
const Users = lazy(() => import('@/pages/Users'));

class Guard extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="page-bg grid min-h-dvh place-items-center p-6 text-center">
        <div><h1 className="text-2xl font-bold">This page could not load</h1><p className="my-4 text-slate">{this.state.error.message}</p><Button onClick={() => window.location.reload()}>Try again</Button></div>
      </div>
    );
  }
}

type Session = { profile: Profile; names: Record<string, string> };
const SEAT_BRANCH = { ghorahi: 1, tulsipur: 2 } as const;

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getSession();
      if (data.session) {
        try { setSession(await rpc<Session>('ml_session')); prefetchAll(); } catch (e) { if (/permission/.test((e as Error).message)) await supabase.auth.signOut(); }
      }
      setChecking(false);
    })();
    const { data } = supabase.auth.onAuthStateChange((event) => { if (event === 'SIGNED_OUT') { setSession(null); queryClient.clear(); } });
    return () => data.subscription.unsubscribe();
  }, []);

  const signIn = useCallback(async (who: string, password: string, seat: Seat) => {
    const email = who.includes('@') ? who : await rpc<string | null>('ml_login_email', { username: who, password });
    const bad = new Error('Wrong email, username or password.');
    if (!email) throw bad;
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw /invalid/i.test(error.message) ? bad : error;
    let s: Session;
    try { s = await rpc<Session>('ml_session'); } catch { await supabase.auth.signOut(); throw new Error('This account is not active. Ask the owner.'); }
    // The card is only a double check. What a user can open is decided by their profile in the database.
    const { role, branch_id } = s.profile;
    const right = seat === 'owner' ? role === 'owner' : role !== 'owner' && (branch_id === SEAT_BRANCH[seat] || (branch_id ?? 0) > 2);
    if (!right) {
      await supabase.auth.signOut();
      throw new Error(`This account is not ${seat === 'owner' ? 'an owner' : `a ${seat[0].toUpperCase()}${seat.slice(1)} admin`} account. Choose the right one above.`);
    }
    queryClient.clear();
    setSession(s);
    prefetchAll();
  }, []);

  if (!configured) return <p className="p-10">MotoLedger is not connected. Copy .env.example to .env and add your Supabase URL and publishable key.</p>;
  if (checking) return <Splash />;
  return (
    <Guard>
      <Routes>
        <Route path="/" element={session ? <Navigate to="/dashboard" replace /> : <Home />} />
        <Route path="/login" element={session ? <Navigate to="/dashboard" replace /> : <Login signIn={signIn} />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        {session ? (
          <Route element={<AppProvider key={session.profile.id} session={session}><AskProvider><Suspense fallback={<Splash />}><Layout onSignOut={() => void supabase.auth.signOut()} /></Suspense></AskProvider></AppProvider>}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/bikes" element={<Inventory />} />
            <Route path="/bikes/:id" element={<BikeDetails />} />
            <Route path="/purchases" element={<Purchases />} />
            <Route path="/purchases/new" element={<AddBike />} />
            <Route path="/repairs" element={<Repairs />} />
            <Route path="/prices" element={<Prices />} />
            <Route path="/sales" element={<Sales />} />
            <Route path="/contacts" element={<Contacts />} />
            <Route path="/dues" element={<Dues />} />
            <Route path="/transfers" element={<Transfers />} />
            <Route path="/general-expenses" element={<GeneralExpenses />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/branches" element={<Branches />} />
            <Route path="/settings" element={<Users />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Route>
        ) : (
          <Route path="*" element={<Navigate to="/login" replace />} />
        )}
      </Routes>
    </Guard>
  );
}
