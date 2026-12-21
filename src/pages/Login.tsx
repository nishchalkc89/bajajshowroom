import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowLeft, ChartNoAxesColumnIncreasing, Crown, Layers, LogIn, Mail, Motorbike, Store } from 'lucide-react';
import { Button, Dialog, Input } from '@/components/ui';
import { Field, Logo } from '@/components/shared';
import { PasswordInput, savePassword } from '@/components/account';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';

const CURVE = 'M0 0H.95C.885 .115 .886 .28 .9 .42C.915 .56 .945 .64 .965 .745C.998 .86 1.012 .93 .986 1H0Z';

/** The dark half of the sign-in screen. */
const Hero = ({ action }: { action?: ReactNode }) => (
  <section className={cn('relative overflow-hidden bg-[#012b3f] text-white lg:h-dvh lg:w-[43.4vw] lg:shrink-0 lg:[clip-path:url(#hero-curve)]', !action && 'max-lg:hidden')}>
    <svg width="0" height="0" className="absolute"><clipPath id="hero-curve" clipPathUnits="objectBoundingBox"><path d={CURVE} /></clipPath></svg>
    <img src="/assets/login-art.webp" alt="" className="absolute inset-x-0 bottom-0 w-full" style={{ maskImage: 'linear-gradient(transparent, #000 12%)' }} />
    <div className="relative font-brand max-lg:px-6 max-lg:pt-8 max-lg:pb-[62vw] lg:pl-[5.6vw]">
      <div className="lg:pt-[3.6vh] lg:pl-[2.6vw]"><Logo className="text-[1.32rem] lg:text-[min(1.48vw,2.5vh)]" /></div>
      <i className="mt-8 block h-1 w-21 rounded bg-linear-to-r from-aqua to-[#0c6e63] lg:mt-[3.4vh]" />
      <h1 className="mt-6 text-[2rem] leading-[1.13] font-bold tracking-[-0.015em] lg:mt-[2.2vh] lg:text-[min(3.05vw,4.75vh)]">Manage Your<br />Recondition Business<br />In One Place</h1>
      <p className="mt-3 max-w-md text-lg text-[#b5d3e2] lg:mt-[1.4vh] lg:w-[29vw] lg:max-w-none lg:text-[min(1.5vw,2.25vh)] lg:leading-[1.38]">Track bike purchases, repair expenses, price changes, sales, branch operations and profit — all in one system.</p>
      <div className="mt-6 flex gap-3 lg:mt-[2.8vh] lg:-ml-[0.5vw] lg:gap-[1.35vw]">
        {([[Motorbike, 'Bike Records'], [Layers, 'Expenses & Reconditioning'], [ChartNoAxesColumnIncreasing, 'Sales & Profit']] as const).map(([I, t]) => (
          <span key={t} className="flex flex-1 flex-col items-center justify-center rounded-xl border border-white/8 bg-[#01404f]/80 px-2 py-3 text-center text-[0.84rem] leading-tight font-bold lg:h-[min(7.2vw,10.9vh)] lg:w-[9.7vw] lg:flex-none lg:px-1 lg:py-0 lg:text-[min(1.17vw,1.8vh)]"><I className="mb-1.5 size-9 text-aqua lg:size-[min(2.9vw,4.4vh)]" />{t}</span>
        ))}
      </div>
      {action}
    </div>
  </section>
);

const Backdrop = ({ children }: { children: ReactNode }) => (
  <div className="relative flex min-h-dvh overflow-hidden bg-linear-to-br from-[#d8ebfb] via-[#e4f1fd] to-[#dcedfb] max-lg:flex-col">
    <i className="absolute -top-[7vw] -right-[6vw] size-[19vw] rounded-full border-[4.5vw] border-[#77e2c9] max-lg:hidden" />
    {children}
  </div>
);

export function Home() {
  return (
    <Backdrop>
      <Hero action={<Link to="/login" className="btn-green mt-8 flex h-13 items-center justify-center gap-3 rounded-xl text-lg font-bold lg:hidden"><LogIn className="size-5" /> Sign In</Link>} />
      <div className="relative grid flex-1 place-items-center p-8 max-lg:hidden">
        <div className="flex w-[min(34vw,34rem)] flex-col items-center rounded-3xl border border-white bg-[#f1f8fe]/90 p-12 text-center font-brand shadow-[0_20px_50px_rgb(60_120_180/0.2)]">
          <Logo dark className="text-[1.6rem]" />
          <p className="my-8 text-xl text-slate">Ghorahi and Tulsipur branches, one set of books.</p>
          <Link to="/login" className="btn-green flex h-14 w-full items-center justify-center gap-3 rounded-xl text-xl font-bold text-white"><LogIn className="size-6" /> Sign In</Link>
        </div>
      </div>
    </Backdrop>
  );
}

export type Seat = 'ghorahi' | 'tulsipur' | 'owner';
const SEATS = [['ghorahi', 'Ghorahi Admin', 'Ghorahi branch only', Store], ['tulsipur', 'Tulsipur Admin', 'Tulsipur branch only', Store], ['owner', 'Owner', 'Both branches & reports', Crown]] as const;

export default function Login({ signIn }: { signIn: (who: string, password: string, seat: Seat) => Promise<void> }) {
  const [seat, setSeat] = useState<Seat>('owner');
  const [who, setWho] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [forgot, setForgot] = useState(false);
  const [email, setEmail] = useState('');
  const submit = async () => {
    setBusy(true);
    setError('');
    try { await signIn(who.trim(), password, seat); } catch (e) { setError((e as Error).message); setBusy(false); }
  };
  const reset = async () => {
    setBusy(true);
    const { error: e } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset-password` });
    setBusy(false);
    if (e) return void toast.error(e.message);
    setForgot(false);
    toast.success('If that email has an account, a reset link is on its way.');
  };
  const box = 'h-[3.55rem] max-lg:h-13 rounded-xl bg-[#f9fcff] px-5 text-[1.25rem] max-lg:text-lg gap-5 border-[#bfd9ee] [&_svg]:size-7';
  return (
    <Backdrop>
      <Hero />
      <div className="relative grid flex-1 place-items-center p-4 sm:p-8 lg:p-[2vw]">
        <form onSubmit={(e) => { e.preventDefault(); void submit(); }} className="flex w-full max-w-[47rem] flex-col rounded-3xl border border-white bg-linear-to-br from-[#f4faff] to-[#eaf3fd] px-5 py-6 font-brand shadow-[0_18px_44px_rgb(60_120_180/0.22)] sm:px-9 lg:text-[0.92rem] lg:[zoom:min(1,calc(100vh/1000px))]">
          <Logo dark className="text-[1.42rem] max-sm:text-[1.2rem]" />
          <h1 className="mt-4 text-center text-[2.5rem] leading-tight font-bold tracking-[-0.02em] text-ocean max-sm:text-[1.9rem]">Admin Sign In</h1>
          <p className="mx-auto mt-1 max-w-[30rem] text-center text-[1.25rem] leading-snug text-[#45576d] max-sm:text-base">Access your branch or owner dashboard to manage purchases, expenses, inventory and sales.</p>
          <p className="mt-6 mb-2 text-[1.3rem] font-bold text-ocean max-sm:text-base">Sign in as</p>
          <div role="radiogroup" aria-label="Sign in as" className="grid grid-cols-3 gap-4 max-sm:gap-2">
            {SEATS.map(([k, t, s, I]) => (
              <button key={k} type="button" role="radio" aria-checked={seat === k} onClick={() => setSeat(k)} className={cn('flex flex-col items-center rounded-2xl border-2 px-1 py-4 text-center transition max-sm:py-3', seat === k ? 'border-[#12905f] bg-[#e1f8ef]' : 'border-[#e0ecf8] bg-[#fbfdff] hover:border-aqua')}>
                <I className={cn('size-10 max-sm:size-8', seat === k ? 'text-[#12905f]' : 'text-[#27405f]')} strokeWidth={1.7} />
                <b className="mt-2 text-[1.3rem] leading-tight font-bold text-ocean max-sm:text-[0.9rem]">{t}</b>
                <span className="mt-1 text-[1.06rem] leading-tight text-[#54677c] max-sm:text-[0.75rem]">{s}</span>
              </button>
            ))}
          </div>
          <label className="mt-6 block"><span className="mb-1.5 block text-[1.3rem] font-bold text-ocean max-sm:text-base">Email or Username</span>
            <Input required icon={<Mail />} className={box} placeholder="Enter your email or username" autoComplete="username" autoCapitalize="none" value={who} onChange={(e) => setWho(e.target.value)} /></label>
          <label className="mt-5 block"><span className="mb-1.5 block text-[1.3rem] font-bold text-ocean max-sm:text-base">Password</span>
            <PasswordInput className={box} value={password} onChange={setPassword} /></label>
          {error && <p role="alert" className="mt-4 rounded-lg bg-[#ffe3e3] px-4 py-2.5 text-[1.05rem] font-medium text-[#a51220]">{error}</p>}
          <Button type="submit" busy={busy} className="mt-6 h-16 gap-4 rounded-xl text-[1.6rem] font-bold max-sm:h-13 max-sm:text-lg">{!busy && <LogIn className="size-7" />} Sign In</Button>
          <div className="mt-7 flex justify-between text-[1.28rem] max-sm:text-base"><button type="button" onClick={() => { setForgot(true); setEmail(who.includes('@') ? who : ''); }} className="font-bold text-[#0c8a55] hover:underline">Forgot password?</button><Link to="/" className="flex items-center gap-2 text-[#45576d] hover:underline"><ArrowLeft className="size-5" /> Back to Home</Link></div>
        </form>
      </div>
      <Dialog open={forgot} onClose={() => setForgot(false)} title="Reset your password" sub="We will email you a link to choose a new one. If you sign in with a username only, ask the owner to set a new password in Users & Settings.">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void reset(); }}>
          <Field label="Email"><Input required type="email" icon={<Mail />} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /></Field>
          <div className="flex justify-end gap-3"><Button variant="line" onClick={() => setForgot(false)}>Cancel</Button><Button type="submit" busy={busy}>Send link</Button></div>
        </form>
      </Dialog>
    </Backdrop>
  );
}

export function ResetPassword() {
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const go = useNavigate();
  return (
    <Backdrop>
      <div className="relative grid flex-1 place-items-center p-4">
        <form className="w-full max-w-md space-y-4 rounded-2xl border border-white bg-card p-8 shadow-xl" onSubmit={async (e) => { e.preventDefault(); if (await savePassword(a, b)) go('/dashboard'); }}>
          <div className="flex justify-center"><Logo dark className="text-[1.2rem]" /></div>
          <h1 className="text-center text-2xl font-bold">Choose a new password</h1>
          <Field label="New password"><PasswordInput value={a} onChange={setA} placeholder="At least 8 characters" autoComplete="new-password" /></Field>
          <Field label="New password again"><PasswordInput value={b} onChange={setB} placeholder="Repeat the new password" autoComplete="new-password" /></Field>
          <Button type="submit" size="lg" className="w-full">Save password</Button>
          <p className="text-center text-slate">The link from your email works once. If it has expired, <Link to="/login" className="font-semibold text-aqua-ink hover:underline">ask for a new one</Link>.</p>
        </form>
      </div>
    </Backdrop>
  );
}
