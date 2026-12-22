import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { QueryClient, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { friendly, rpc, supabase } from './supabase';
import { today as todayIso } from './format';

// ---------------------------------------------------------------- records
export type Status = 'in_stock' | 'under_repair' | 'ready_for_sale' | 'sold';
type Void = { voided_at: string | null; void_reason: string | null };
export type Branch = { id: number; code: string; name: string; address: string | null; phone: string | null; active: boolean };
export type Profile = { id: string; full_name: string; username: string; email: string | null; phone: string | null; role: 'owner' | 'branch_admin'; branch_id: number | null; avatar_path: string | null; active: boolean; created_at: string };
export type Person = { id: number; branch_id: number; name: string; phone: string; address: string | null; citizenship_no: string | null; note: string | null; is_seller: boolean; is_buyer: boolean; archived_at: string | null; created_at: string };
export type Bike = {
  id: number; bike_id: number; cycle_no: number; stock_id: string; branch_id: number; origin_branch_id: number; status: Status; condition: 'good' | 'average' | 'major_repair'; odometer: number | null; expected_price: number | null; note: string | null;
  inspected_at: string | null; inspection_note: string | null; ready_at: string | null; sold_at: string | null; archived_at: string | null; archive_reason: string | null; created_at: string;
  registration_no: string; engine_no: string | null; chassis_no: string | null; brand: string; model: string; year: number | null; color: string | null; cc: number | null;
  purchase_id: number | null; voucher_no: string | null; purchase_branch_id: number | null; seller_id: number | null; purchase_price: number; purchase_date: string; purchase_method: string; purchase_note: string | null; purchased_by: string | null;
  seller_paid: number; expense_total: number; expense_count: number; investment: number;
  sale_id: number | null; invoice_no: string | null; sale_branch_id: number | null; buyer_id: number | null; final_price: number | null; sale_costs: number | null; sale_date: string | null; gross_profit: number | null; net_profit: number | null;
  photo_path: string | null; open_transfer_id: number | null;
  purchase_due_date: string | null; sale_due_date: string | null; sale_method: string | null;
  emi_count: number | null; emi_every: 'week' | 'month' | null; emi_start: string | null; emi_total: number | null; emi_paid_before: number | null;
};
export type Payment = Void & { id: number; branch_id: number; amount: number; method: string; paid_on: string; note: string | null; created_by: string; created_at: string };
export type Category = { id: number; name: string; sort: number; active: boolean; kind?: 'operating' | 'withdrawal' };
export type BikeExpense = Void & { id: number; cycle_id: number; branch_id: number; category_id: number; amount: number; description: string; supplier: string | null; expense_date: string; receipt_path: string | null; created_by: string; created_at: string };
export type PriceChange = { id: number; cycle_id: number; branch_id: number; kind: 'purchase' | 'expected' | 'final'; old_price: number | null; new_price: number; reason: string; changed_by: string; changed_at: string };
export type Sale = { id: number; invoice_no: string; cycle_id: number; branch_id: number; buyer_id: number; price: number; discount: number; final_price: number; sale_costs: number; sale_date: string; payment_method: string; due_date: string | null; emi_count: number | null; emi_every: 'week' | 'month' | null; emi_start: string | null; emi_total: number | null; emi_paid_before: number | null; note: string | null; cancelled_at: string | null; cancel_reason: string | null; created_by: string; created_at: string };
export type Transfer = { id: number; transfer_no: string; cycle_id: number; from_branch_id: number; to_branch_id: number; status: 'pending' | 'approved' | 'in_transit' | 'completed' | 'rejected' | 'cancelled'; transfer_date: string; reason: string; note: string | null; requested_by: string; requested_at: string; approved_at: string | null; dispatched_at: string | null; received_at: string | null; closed_at: string | null; close_reason: string | null };
export type Doc = { id: number; cycle_id: number; branch_id: number; kind: 'photo' | 'bluebook' | 'seller_id' | 'agreement' | 'other'; name: string; path: string; mime: string | null; size: number | null; archived_at: string | null; created_at: string };
export type Draft = { id: number; branch_id: number; title: string; data: any; updated_at: string; created_by: string };
export type GeneralExpense = Void & { id: number; voucher_no: string; branch_id: number; category_id: number; amount: number; expense_date: string; description: string; payee: string | null; receipt_path: string | null; created_by: string; created_at: string };
export type Audit = { id: number; branch_id: number | null; cycle_id: number | null; actor_id: string | null; action: string; entity: string; summary: string; created_at: string };
export type Notice = { id: number; title: string; body: string | null; link: string | null; read_at: string | null; created_at: string };
export type Settings = { id: number; business_name: string; tagline: string; pan_no: string | null; invoice_note: string };

export type Tables = {
  branches: Branch; profiles: Profile; people: Person; bike_overview: Bike; purchase_payments: Payment & { purchase_id: number }; expense_categories: Category; bike_expenses: BikeExpense;
  price_history: PriceChange; sales: Sale; sale_payments: Payment & { sale_id: number }; branch_transfers: Transfer; bike_documents: Doc; purchase_drafts: Draft;
  general_expense_categories: Category; general_expenses: GeneralExpense; general_expense_payments: Payment & { expense_id: number }; app_settings: Settings;
};

// ---------------------------------------------------------------- reading
export const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: true } } });

const PAGE = 1000;
async function fetchAll(table: string) {
  const out: unknown[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase.from(table).select('*').order('id').range(from, from + PAGE - 1);
    if (error) throw new Error(friendly(error));
    out.push(...data);
    if (data.length < PAGE) return out;
  }
}
const tableQuery = (t: string) => ({ queryKey: ['table', t], queryFn: () => fetchAll(t) });

/** Every row of a table the signed-in user may see. Row-level security decides which. */
export function useRows<K extends keyof Tables>(table: K): Tables[K][] {
  return useSuspenseQuery(tableQuery(table)).data as Tables[K][];
}
/** Load the common tables side by side, so pages do not wait for them one after another. */
export const prefetchAll = () =>
  (['branches', 'bike_overview', 'people', 'sales', 'sale_payments', 'bike_expenses', 'expense_categories', 'general_expenses', 'general_expense_categories', 'general_expense_payments', 'branch_transfers', 'purchase_payments', 'app_settings', 'profiles', 'price_history', 'bike_documents', 'purchase_drafts'] as const)
    .forEach((t) => void queryClient.prefetchQuery(tableQuery(t)));

export function useAudit(cycleId?: number): Audit[] {
  return useSuspenseQuery({
    queryKey: ['table', 'audit_logs', cycleId ?? 'all'],
    queryFn: async () => {
      let q = supabase.from('audit_logs').select('*').order('id', { ascending: false }).limit(1000);
      if (cycleId) q = q.eq('cycle_id', cycleId);
      const { data, error } = await q;
      if (error) throw new Error(friendly(error));
      return (data as Audit[]).sort((a, b) => b.created_at.localeCompare(a.created_at));
    },
  }).data;
}

// ---------------------------------------------------------------- changing
/** Run a database function, show the outcome, and refresh everything on screen. */
export function useAction() {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const run = useCallback(
    async <T = any,>(fn: string, p: Record<string, unknown>, success?: string): Promise<T | null> => {
      setBusy(true);
      try {
        const out = await rpc<T>(fn, p);
        // Tables not on screen are dropped, not just marked stale: otherwise the next page or a
        // printed voucher would first show the figures from before this change.
        qc.removeQueries({ queryKey: ['table'], type: 'inactive' });
        await qc.invalidateQueries({ queryKey: ['table'] });
        if (success) toast.success(success);
        return out ?? ({} as T);
      } catch (e) {
        toast.error((e as Error).message);
        return null;
      } finally {
        setBusy(false);
      }
    },
    [qc],
  );
  return [run, busy] as const;
}

// ---------------------------------------------------------------- who and where
type Session = { profile: Profile; names: Record<string, string> };
type AppCtx = Session & { isOwner: boolean; scope: number | null; setScope: (b: number | null) => void };
const Ctx = createContext<AppCtx | null>(null);
export function AppProvider({ session, children }: { session: Session; children: ReactNode }) {
  const isOwner = session.profile.role === 'owner';
  const [picked, setScope] = useState<number | null>(null);
  const value = useMemo(() => ({ ...session, isOwner, scope: isOwner ? picked : session.profile.branch_id, setScope }), [session, isOwner, picked]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useApp = () => useContext(Ctx)!;

export function useBranches() {
  const { scope, isOwner, profile } = useApp();
  const branches = useRows('branches');
  return {
    branches,
    mine: isOwner ? branches.filter((b) => b.active) : branches.filter((b) => b.id === profile.branch_id),
    name: (id: number | null | undefined) => branches.find((b) => b.id === id)?.name ?? '—',
    inScope: (id: number | null | undefined) => scope === null || id === scope,
  };
}

// ---------------------------------------------------------------- figures
export const STATUS: Record<Status, string> = { in_stock: 'In Stock', under_repair: 'Under Repair', ready_for_sale: 'Ready for Sale', sold: 'Sold' };
export const METHODS = ['Cash', 'Bank', 'eSewa', 'Khalti', 'Cheque', 'Other'];

/** How a next-payment date reads: overdue dates in red, today and the next 3 days in amber. */
export const dueTone = (d: string | null | undefined) => {
  if (!d) return 'none' as const;
  const days = Math.round((new Date(`${d}T00:00:00`).getTime() - new Date(`${todayIso()}T00:00:00`).getTime()) / 86400000);
  return days < 0 ? ('late' as const) : days <= 3 ? ('soon' as const) : ('later' as const);
};
export const bikeName = (b: Pick<Bike, 'brand' | 'model'>) => `${b.brand} ${b.model}`;
export const live = <T extends { voided_at: string | null }>(rows: T[]) => rows.filter((r) => !r.voided_at);
export const change = (now: number, before: number | null) => (before === null || before === 0 ? null : ((now - before) / Math.abs(before)) * 100);

/** Bikes a branch holds (archived ones left out). */
export function useHeldBikes() {
  const { inScope } = useBranches();
  const rows = useRows('bike_overview');
  const { scope } = useApp();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => rows.filter((b) => !b.archived_at && inScope(b.branch_id)), [rows, scope]);
}
/** Active sales in scope, each with its bike's cost and profit. */
export function useSoldBikes() {
  const { inScope } = useBranches();
  const rows = useRows('bike_overview');
  const { scope } = useApp();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => rows.filter((b) => b.sale_id && inScope(b.sale_branch_id)), [rows, scope]);
}
/** General expenses in scope, split into operating costs and owner withdrawals. */
export function useGeneralExpenses() {
  const { inScope } = useBranches();
  const rows = useRows('general_expenses');
  const cats = useRows('general_expense_categories');
  const { scope } = useApp();
  return useMemo(() => {
    const by = new Map(cats.map((c) => [c.id, c]));
    return live(rows).filter((e) => inScope(e.branch_id)).map((e) => ({ ...e, category: by.get(e.category_id)?.name ?? '—', withdrawal: by.get(e.category_id)?.kind === 'withdrawal' }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, cats, scope]);
}
