// End-to-end test of supabase/setup.sql on a throwaway in-memory Postgres:  npm run test:sql
import fs from 'node:fs';
import path from 'node:path';
import { openDb, rpc, select, as, root } from './local-supabase.mjs';

const db = await openDb('memory://');
await db.exec(fs.readFileSync(path.join(root, 'supabase', 'setup.sql'), 'utf8')); // must be safe to run twice

let failed = 0;
let count = 0;
const ok = (cond, label, extra = '') => {
  count++;
  if (!cond) failed++;
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra !== '' ? `  → ${extra}` : ''}`);
};
const refuses = async (label, fn, match) => {
  let e;
  try { await fn(); } catch (x) { e = x; }
  ok(e && (match instanceof RegExp ? match.test(e.message) : e.code === match), label, e ? e.message : 'was allowed');
};
const q = (o) => new URLSearchParams(Object.entries(o).map(([k, v]) => [k, `eq.${v}`]));
const days = (n) => new Date(Date.now() + 5.75 * 3600000 + n * 86400000).toISOString().slice(0, 10);

// --- people who sign in
await db.query(`select ml_private.create_owner('boss', 'boss@example.com', 'password-1', 'The Owner')`);
await refuses('a second bootstrap owner is refused', () => db.query(`select ml_private.create_owner('x', '', 'password-1', 'X')`), /already exists/);
const owner = (await db.query(`select id from public.profiles where username = 'boss'`)).rows[0].id;
const O = (fn, p) => rpc(db, owner, fn, p);
const gh = (await O('ml_save_user', { full_name: 'G Admin', username: 'gadmin', password: 'password-2', role: 'branch_admin', branch_id: 1 })).id;
const tu = (await O('ml_save_user', { full_name: 'T Admin', username: 'tadmin', password: 'password-3', role: 'branch_admin', branch_id: 2 })).id;
const G = (fn, p) => rpc(db, gh, fn, p);
const T = (fn, p) => rpc(db, tu, fn, p);
ok((await rpc(db, null, 'ml_login_email', { username: 'Boss', password: 'password-1' })) === 'boss@example.com', 'username sign-in finds the account when the password is right');
ok((await rpc(db, null, 'ml_login_email', { username: 'boss', password: 'nope' })) === null, 'a wrong password reveals nothing');
for (let i = 0; i < 10; i++) await rpc(db, null, 'ml_login_email', { username: 'tadmin', password: 'guess' });
await refuses('username sign-in locks after 10 wrong tries', () => rpc(db, null, 'ml_login_email', { username: 'tadmin', password: 'password-3' }), /Too many/);

// --- purchase
const buy = (over = {}) => ({
  branch_id: 1, price: '1,45,000', purchase_date: days(-9), method: 'Cash', expected_price: 190000,
  seller: { name: 'Ramesh Thapa', phone: '9841234567', address: 'Dang', citizenship_no: '12-34' },
  bike: { brand: 'Bajaj', model: 'Pulsar 220F', registration_no: 'Lu 45 Pa 1234', engine_no: 'ENG1', chassis_no: 'CHS1', year: 2020, cc: 220, odometer: 21000 },
  payments: [{ amount: 50000, paid_on: days(-9), method: 'Cash', note: 'Advance' }], due_date: days(5), ...over,
});
const p1 = await G('ml_register_purchase', buy());
ok(p1.stock_id === `GH-${days(0).slice(0, 4)}-0001`, 'stock ID', p1.stock_id);
const bike = async (who, id) => (await select(db, who, 'bike_overview', q({ id })))[0];
let b = await bike(gh, p1.cycle_id);
ok(b.purchase_price === 145000 && b.seller_paid === 50000 && b.investment === 145000 && b.status === 'in_stock', 'purchase saved with advance');
ok(b.purchase_due_date === days(5), 'the next payment date to the seller is saved', b.purchase_due_date);
await refuses('a balance left with the seller needs a next payment date', () => G('ml_register_purchase', buy({ due_date: null, bike: { brand: 'B', model: 'M', registration_no: 'Lu 3 Pa 3' } })), /next payment date/);
await refuses('same registration (spaced differently) cannot be in stock twice', () => G('ml_register_purchase', buy({ bike: { ...buy().bike, registration_no: 'LU45PA-1234' } })), /already in inventory/);
await refuses('same chassis on another registration is refused', () => G('ml_register_purchase', buy({ bike: { ...buy().bike, registration_no: 'Lu 1 Pa 1', engine_no: 'E9' } })), /chassis/);
await refuses('overpaying the seller is refused', () => G('ml_register_purchase', buy({ bike: { brand: 'B', model: 'M', registration_no: 'Lu 2 Pa 2' }, payments: [{ amount: 200000 }] })), /more than the purchase price/);
ok((await db.query(`select count(*)::int n from public.bikes`)).rows[0].n === 1, 'a refused purchase leaves nothing behind (one transaction)');
await refuses('a negative price is refused', () => G('ml_register_purchase', buy({ price: -5 })), /valid amount/);
await refuses('a future purchase date is refused', () => G('ml_register_purchase', buy({ purchase_date: days(2) })), /future/);
await refuses('a part payment to the seller needs the next payment date', () => G('ml_add_purchase_payment', { purchase_id: b.purchase_id, amount: 45000, method: 'Bank' }), /next payment date/);
await refuses('the next payment date cannot be before the payment', () => G('ml_add_purchase_payment', { purchase_id: b.purchase_id, amount: 45000, method: 'Bank', due_date: days(-20) }), /cannot be before/);
await G('ml_add_purchase_payment', { purchase_id: b.purchase_id, amount: 45000, method: 'Bank', due_date: days(9) });
ok((await bike(gh, p1.cycle_id)).purchase_due_date === days(9), 'paying part of the balance moves the next payment date');
await refuses('paying the seller more than the balance is refused', () => G('ml_add_purchase_payment', { purchase_id: b.purchase_id, amount: 50001 }), /50,000 is left/);
await refuses('purchase price cannot drop below what was paid', () => G('ml_update_purchase', { purchase_id: b.purchase_id, price: 90000, purchase_date: days(-9), reason: 'x' }), /already been paid/);

// --- repair expenses and price
const e1 = await G('ml_save_bike_expense', { cycle_id: p1.cycle_id, category_id: 1, amount: 8500, description: 'Engine', expense_date: days(-7), supplier: 'Dang Auto' });
const e2 = await G('ml_save_bike_expense', { cycle_id: p1.cycle_id, category_id: 2, amount: 12000, description: 'Paint', expense_date: days(-5) });
b = await bike(gh, p1.cycle_id);
ok(b.status === 'under_repair' && b.investment === 165500, 'expenses move the bike to repair and raise the investment', b.investment);
await G('ml_save_bike_expense', { id: e1.id, category_id: 1, amount: 10000, description: 'Engine', expense_date: days(-7) });
const e3 = await G('ml_save_bike_expense', { cycle_id: p1.cycle_id, category_id: 5, amount: 999, description: 'Mistake' });
await refuses('removing an expense needs a reason', () => G('ml_void', { kind: 'bike_expenses', id: e3.id }), /Reason is required/);
await G('ml_void', { kind: 'bike_expenses', id: e3.id, reason: 'Typed twice' });
b = await bike(gh, p1.cycle_id);
ok(b.investment === 167000 && b.expense_count === 2, 'edits and voids are reflected', b.investment);
await refuses('an expense dated before the purchase is refused', () => G('ml_save_bike_expense', { cycle_id: p1.cycle_id, category_id: 1, amount: 1, description: 'x', expense_date: days(-30) }), /before the purchase/);
await refuses('a price change needs a reason', () => G('ml_set_price', { cycle_id: p1.cycle_id, price: 195000 }), /Reason/);
await G('ml_set_price', { cycle_id: p1.cycle_id, price: 195000, reason: 'Festival demand' });
const hist = (await select(db, gh, 'price_history', q({ cycle_id: p1.cycle_id }))).filter((h) => h.kind === 'expected');
ok(hist.length === 2 && hist.some((h) => h.old_price === 190000 && h.new_price === 195000 && h.changed_by === gh && h.reason === 'Festival demand'), 'price history keeps old, new, reason and user');

// --- branch isolation
ok((await select(db, tu, 'bike_overview')).length === 0 && (await select(db, tu, 'people')).length === 0 && (await select(db, tu, 'purchases')).length === 0 && (await select(db, tu, 'audit_logs')).length === 0, 'Tulsipur sees none of Ghorahi\'s records');
ok((await select(db, owner, 'bike_overview')).length === 1, 'the owner sees them');
await refuses('Tulsipur cannot add an expense to a Ghorahi bike', () => T('ml_save_bike_expense', { cycle_id: p1.cycle_id, category_id: 1, amount: 1, description: 'x' }), /not found/);
await refuses('Tulsipur cannot edit a Ghorahi expense', () => T('ml_save_bike_expense', { id: e1.id, category_id: 1, amount: 1, description: 'x' }), /not found/);
await refuses('Tulsipur cannot sell a Ghorahi bike', () => T('ml_record_sale', { cycle_id: p1.cycle_id, price: 1, buyer: { name: 'A', phone: '9800000000' } }), /not found/);
await refuses('Tulsipur cannot register in Ghorahi by sending branch 1', () => T('ml_register_purchase', buy({ bike: { brand: 'B', model: 'M', registration_no: 'X 1' } })), '42501');
await refuses('Tulsipur cannot void a Ghorahi payment', () => T('ml_void', { kind: 'purchase_payments', id: 1, reason: 'x' }), /not found/);
await refuses('Tulsipur cannot attach a file from Ghorahi\'s folder', async () => {
  const x = await T('ml_register_purchase', buy({ branch_id: 2, bike: { brand: 'B', model: 'M', registration_no: 'Tu 1' }, documents: [{ kind: 'photo', name: 'a', path: '1/bikes/secret.jpg' }] }));
  return x;
}, '42501');
for (const t of ['bikes', 'sales', 'purchases', 'purchase_payments', 'profiles', 'audit_logs', 'price_history', 'branches']) {
  for (const [who, id] of [['owner', owner], ['anon', null]]) {
    let blocked = 0;
    for (const sql of [`insert into public.${t} default values`, `update public.${t} set id = id`, `delete from public.${t}`]) {
      try { await as(db, id, (tx) => tx.query(sql)); } catch (e) { if (e.code === '42501') blocked++; }
    }
    ok(blocked === 3, `${who} cannot write ${t} directly`);
  }
}
await refuses('anon cannot read bikes', () => select(db, null, 'bike_overview'), '42501');
await refuses('anon cannot call functions', () => rpc(db, null, 'ml_save_branch', { code: 'ZZ', name: 'Z' }), '42501');
await refuses('signed-in users cannot reach the private helpers', () => as(db, gh, (tx) => tx.query(`select ml_private.create_login('a@b.co', 'password-1')`)), '42501');
await refuses('an admin cannot create users', () => G('ml_save_user', { full_name: 'X', username: 'xxx', password: 'password-9', role: 'owner' }), '42501');
await refuses('an admin cannot promote themself', () => G('ml_save_user', { id: gh, full_name: 'G', username: 'gadmin', role: 'owner' }), '42501');
await G('ml_update_my_profile', { full_name: 'G Admin', role: 'owner', branch_id: 2 });
const me = (await db.query(`select role, branch_id from public.profiles where id = $1`, [gh])).rows[0];
ok(me.role === 'branch_admin' && me.branch_id === 1, 'role and branch sent with a profile edit are ignored');
ok((await select(db, gh, 'profiles')).length === 1, 'an admin sees only their own profile');

// --- files
const put = (who, name) => as(db, who, (tx) => tx.query(`insert into storage.objects (bucket_id, name) values ('motoledger', $1)`, [name]));
const files = async (who) => (await as(db, who, (tx) => tx.query(`select name from storage.objects order by name`))).rows.map((r) => r.name).join();
await put(gh, '1/bikes/blue.jpg');
await put(gh, '1/bikes/id.jpg');
await refuses('Ghorahi cannot upload to Tulsipur\'s folder', () => put(gh, '2/bikes/a.jpg'), '42501');
await refuses('nobody can upload over another user\'s photo', () => put(gh, `avatars/${owner}/a.jpg`), '42501');
ok((await files(tu)) === '' && (await files(gh)).split(',').length === 2, 'files are visible only inside the branch');
await G('ml_add_documents', { cycle_id: p1.cycle_id, documents: [{ kind: 'bluebook', name: 'blue.jpg', path: '1/bikes/blue.jpg' }, { kind: 'seller_id', name: 'id.jpg', path: '1/bikes/id.jpg' }] });

// --- transfer
const tr = await G('ml_create_transfer', { cycle_id: p1.cycle_id, to_branch_id: 2, reason: 'High demand' });
await refuses('a bike with an open transfer cannot be sold', () => G('ml_record_sale', { cycle_id: p1.cycle_id, price: 1000, buyer: { name: 'A', phone: '9800000000' } }), /open branch transfer/);
await refuses('a second open transfer is refused', () => G('ml_create_transfer', { cycle_id: p1.cycle_id, to_branch_id: 2, reason: 'x' }), /open branch transfer/);
await refuses('an admin cannot approve', () => G('ml_transfer_action', { id: tr.id, action: 'approve' }), '42501');
await refuses('dispatch before approval is refused', () => G('ml_transfer_action', { id: tr.id, action: 'dispatch' }), /approved before/);
await O('ml_transfer_action', { id: tr.id, action: 'approve' });
await refuses('the receiving branch cannot dispatch', () => T('ml_transfer_action', { id: tr.id, action: 'dispatch' }), '42501');
await G('ml_transfer_action', { id: tr.id, action: 'dispatch' });
await refuses('the sending branch cannot confirm receipt', () => G('ml_transfer_action', { id: tr.id, action: 'receive' }), '42501');
await T('ml_transfer_action', { id: tr.id, action: 'receive' });
b = await bike(tu, p1.cycle_id);
ok(b.branch_id === 2 && b.stock_id === p1.stock_id && b.investment === 167000, 'Tulsipur now holds the same record with its full cost', b.investment);
ok((await db.query(`select count(*)::int n from public.inventory_cycles`)).rows[0].n === 1, 'the transfer did not duplicate the motorcycle');
ok((await files(tu)) === '1/bikes/blue.jpg', 'the bluebook follows the bike, the seller\'s ID does not');
ok((await select(db, tu, 'people')).length === 0, 'the seller\'s contact stays private to Ghorahi');
await refuses('Ghorahi can no longer change the bike', () => G('ml_set_price', { cycle_id: p1.cycle_id, price: 1, reason: 'x' }), /not found/);

// --- sale
await T('ml_set_bike_status', { cycle_id: p1.cycle_id, status: 'ready_for_sale' });
await refuses('receiving more than the price is refused', () => T('ml_record_sale', { cycle_id: p1.cycle_id, price: 190000, received: 190001, buyer: { name: 'Bikash', phone: '9811111111' } }), /more than the final/);
const s1 = await T('ml_record_sale', { cycle_id: p1.cycle_id, price: 195000, discount: 5000, sale_costs: 2000, received: 100000, due_date: days(7), buyer: { name: 'Bikash', phone: '9811111111' }, method: 'Cash' });
b = await bike(tu, p1.cycle_id);
ok(b.status === 'sold' && b.final_price === 190000 && b.gross_profit === 23000 && b.net_profit === 21000, 'gross profit 23,000 and net 21,000', `${b.gross_profit} / ${b.net_profit}`);
await refuses('selling twice is refused', () => T('ml_record_sale', { cycle_id: p1.cycle_id, price: 190000, buyer: { name: 'C', phone: '9811111112' } }), /already sold/);
ok(b.sale_due_date === days(7), 'the next payment date from the buyer is saved');
await T('ml_add_sale_payment', { sale_id: s1.id, amount: 60000, due_date: days(14) });
ok((await bike(tu, p1.cycle_id)).sale_due_date === days(14), 'a part payment from the buyer moves the next payment date');
await refuses('collecting more than the balance is refused', () => T('ml_add_sale_payment', { sale_id: s1.id, amount: 30001 }), /30,000 is outstanding/);
await refuses('another branch cannot move the date', () => G('ml_set_due_date', { sale_id: s1.id, due_date: days(30) }), /not found/);
await T('ml_set_due_date', { sale_id: s1.id, due_date: days(30) });
ok((await bike(tu, p1.cycle_id)).sale_due_date === days(30), 'the next payment date can be moved without a payment');
await T('ml_add_sale_payment', { sale_id: s1.id, amount: 20000, due_date: days(20) });
await T('ml_add_sale_payment', { sale_id: s1.id, amount: 10000 });
ok((await bike(tu, p1.cycle_id)).sale_due_date === null, 'paying off the balance clears the next payment date');
await refuses('an admin cannot change costs after the sale', () => T('ml_save_bike_expense', { cycle_id: p1.cycle_id, category_id: 1, amount: 5, description: 'late' }), /Only the owner/);
await T('ml_cancel_sale', { id: s1.id, reason: 'Buyer backed out' });
b = await bike(tu, p1.cycle_id);
ok(b.status === 'ready_for_sale' && b.sale_id === null && (await select(db, tu, 'sale_payments')).every((x) => x.voided_at), 'a cancelled sale returns the bike and voids its payments');
await refuses('selling with a balance needs the next payment date', () => T('ml_record_sale', { cycle_id: p1.cycle_id, price: 190000, received: 1000, buyer: { name: 'Bikash', phone: '9811111111' } }), /next payment date/);
await refuses('split payments cannot add up to more than the price', () => T('ml_record_sale', { cycle_id: p1.cycle_id, price: 190000, payments: [{ amount: 100000, method: 'Cash' }, { amount: 90001, method: 'eSewa' }], buyer: { name: 'Bikash', phone: '9811111111' } }), /more than the final/);
const s2 = await T('ml_record_sale', { cycle_id: p1.cycle_id, price: 190000, payments: [{ amount: '1,00,000', method: 'Cash' }, { amount: '90,000', method: 'eSewa' }], buyer: { name: 'Bikash', phone: '9811111111' } });
{ const s = (await select(db, tu, 'sales')).find((x) => x.id === s2.id); const pays = (await select(db, tu, 'sale_payments')).filter((x) => x.sale_id === s2.id);
  ok(s.payment_method === 'Cash + eSewa' && s.due_date === null && pays.length === 2 && pays.map((x) => x.method).join() === 'Cash,eSewa', 'half cash, half online is saved as two payments', s.payment_method); }
ok(s2.invoice_no.endsWith('0002') && (await select(db, tu, 'sales')).length === 2, 'resold under a new invoice, the old one is kept', s2.invoice_no);

// --- buy it back
const p2 = await G('ml_register_purchase', buy({ purchase_date: days(0), price: 160000, payments: [] }));
const rows = (await db.query(`select count(distinct bike_id)::int bikes, count(*)::int cycles, max(cycle_no) as n from public.inventory_cycles`)).rows[0];
ok(rows.bikes === 1 && rows.cycles === 2 && rows.n === 2 && p2.stock_id !== p1.stock_id, 'a repurchase is a new cycle of the same motorcycle', p2.stock_id);
await refuses('the old sale cannot be cancelled after the repurchase', () => T('ml_cancel_sale', { id: s2.id, reason: 'x' }), /bought back/);
await refuses('only the owner can archive a bike', () => G('ml_archive_bike', { cycle_id: p2.cycle_id, reason: 'x' }), '42501');

// --- general expenses
const g1 = await G('ml_save_general_expense', { branch_id: 1, category_id: 1, amount: 30000, description: 'Rent', paid: 10000, method: 'Bank' });
await refuses('overpaying an expense is refused', () => G('ml_add_general_payment', { expense_id: g1.id, amount: 20001 }), /20,000 is left/);
await G('ml_add_general_payment', { expense_id: g1.id, amount: 20000 });
await G('ml_save_general_expense', { branch_id: 1, category_id: 10, amount: 40000, description: 'Personal' });
const totals = (await db.query(`select c.kind, sum(e.amount)::int as t from public.general_expenses e join public.general_expense_categories c on c.id = e.category_id group by 1 order by 1`)).rows;
ok(totals[0].t === 30000 && totals[1].kind === 'withdrawal' && totals[1].t === 40000, 'owner withdrawals are kept apart from operating expenses');
ok((await select(db, tu, 'general_expenses')).length === 0, 'Tulsipur does not see Ghorahi\'s expenses');

// --- contacts, drafts, notifications, users
const imp = await G('ml_import_people', { branch_id: 1, rows: [{ name: 'Ok One', phone: '9800000001', type: 'Buyer' }, { name: 'Bad', phone: 'abc' }] });
ok(imp.imported === 1 && imp.errors[0].row === 2, 'import keeps good rows and reports bad ones');
const d = await G('ml_save_draft', { branch_id: 1, title: 'Half done', data: { a: 1 } });
ok((await select(db, gh, 'purchase_drafts')).length === 1 && (await select(db, tu, 'purchase_drafts')).length === 0, 'drafts stay in the branch');
await T('ml_delete_draft', { id: d.id });
ok((await select(db, gh, 'purchase_drafts')).length === 1, 'another branch cannot delete a draft');
ok((await select(db, owner, 'notifications')).length > 3 && (await select(db, tu, 'notifications')).every((n) => n.user_id === tu), 'notifications reach the owner and stay personal');
ok((await select(db, owner, 'audit_logs')).length > 20, 'changes are in the audit log');
await refuses('the owner cannot lock themself out', () => O('ml_save_user', { id: owner, full_name: 'The Owner', username: 'boss', role: 'owner', active: false }), /your own role/);
await O('ml_save_user', { id: tu, full_name: 'T Admin', username: 'tadmin', role: 'branch_admin', branch_id: 2, active: false });
ok((await select(db, tu, 'bike_overview')).length === 0, 'a deactivated user sees nothing');
await refuses('a deactivated user can do nothing', () => T('ml_save_draft', { branch_id: 2, data: {} }), '42501');
await refuses('a branch holding bikes cannot be closed', () => O('ml_save_branch', { id: 1, code: 'GH', name: 'Ghorahi', active: false }), /Move or sell/);

// --- EMI: 1,20,000 sale, 30,000 down, the rest in 3 monthly installments
{
  const add = (d, months) => { const x = new Date(`${d}T00:00:00Z`); x.setUTCMonth(x.getUTCMonth() + months); return x.toISOString().slice(0, 10); };
  const e = await O('ml_register_purchase', buy({ branch_id: 1, price: 80000, payments: [{ amount: 80000, paid_on: days(-9) }], due_date: null, seller: { name: 'Emi Seller', phone: '9800000777' }, bike: { brand: 'Bajaj', model: 'Platina', registration_no: 'Lu 88 Pa 8888' } }));
  await O('ml_set_bike_status', { cycle_id: e.cycle_id, status: 'ready_for_sale' });
  await refuses('an EMI needs at least 2 installments', () => O('ml_record_sale', { cycle_id: e.cycle_id, price: 120000, received: 30000, emi: { count: 1, every: 'month', start: days(30) }, buyer: { name: 'Emi Buyer', phone: '9800000888' } }), /between 2 and 60/);
  const es = await O('ml_record_sale', { cycle_id: e.cycle_id, price: 120000, received: 30000, emi: { count: 3, every: 'month', start: days(30) }, buyer: { name: 'Emi Buyer', phone: '9800000888' } });
  const sale = async () => (await select(db, owner, 'sales')).find((x) => x.id === es.id);
  let s = await sale();
  ok(s.emi_count === 3 && s.emi_total === 90000 && s.emi_paid_before === 30000 && s.due_date === days(30), 'an EMI sale saves 3 installments of the 90,000 left, first one due', JSON.stringify([s.emi_count, s.emi_total, s.due_date]));
  await O('ml_add_sale_payment', { sale_id: es.id, amount: 30000 });
  ok((await sale()).due_date === add(days(30), 1), 'paying the first installment moves the next date one month on (no date needed)', (await sale()).due_date);
  await O('ml_add_sale_payment', { sale_id: es.id, amount: 10000 });
  ok((await sale()).due_date === add(days(30), 1), 'a part of an installment keeps that installment due');
  const pid = (await select(db, owner, 'sale_payments')).filter((x) => x.sale_id === es.id).pop().id;
  await O('ml_void', { kind: 'sale_payments', id: pid, reason: 'test' });
  await O('ml_add_sale_payment', { sale_id: es.id, amount: 30000 });
  ok((await sale()).due_date === add(days(30), 2), 'after the second installment the third is next', (await sale()).due_date);
  await refuses('a single date cannot be set on an EMI sale', () => O('ml_set_due_date', { sale_id: es.id, due_date: days(3) }), /EMI plan/);
  await O('ml_set_emi', { sale_id: es.id, count: 2, every: 'week', start: days(7) });
  s = await sale();
  ok(s.emi_count === 2 && s.emi_total === 30000 && s.emi_every === 'week' && s.due_date === days(7), 'the plan can be redone for what is left (30,000 in 2 weeks)');
  await refuses('removing a plan needs a date for the balance', () => O('ml_set_emi', { sale_id: es.id, count: null }), /next payment date/);
  await O('ml_set_emi', { sale_id: es.id, count: null, due_date: days(10) });
  s = await sale();
  ok(s.emi_count === null && s.due_date === days(10), 'the plan can be taken off, leaving one date');
  await O('ml_set_emi', { sale_id: es.id, count: 2, every: 'month', start: days(5) });
  await O('ml_add_sale_payment', { sale_id: es.id, amount: 30000 });
  ok((await sale()).due_date === null, 'paying everything clears the next date');
}

console.log(`\n${count - failed} of ${count} checks passed`);
process.exit(failed ? 1 : 0);
