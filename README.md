# MotoLedger

Second-hand motorcycle purchase, reconditioning, stock and resale for two branches (Ghorahi and Tulsipur).
React, TypeScript, Vite and Tailwind in the browser; Supabase (Postgres, Auth, Storage) behind it.

## Put it online

1. **Create a Supabase project** at supabase.com. Choose a region near Nepal, such as Mumbai or Singapore.
2. **Create the database.** Open SQL Editor, paste all of `supabase/setup.sql` and press Run. It is safe to run again after an update.
3. **Create the owner.** In a new SQL Editor query, with your own details:
   ```sql
   select ml_private.create_owner('username', 'you@example.com', 'a-strong-password', 'Full Name');
   ```
4. **Turn off public sign-ups.** Authentication → Sign In / Providers → switch off "Allow new users to sign up".
5. **Deploy on Vercel.** Import the repository (framework: Vite; the settings in `vercel.json` are picked up). Add two environment variables from Supabase → Project Settings → API Keys:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY` (the *publishable* key, never the secret / service_role key)
6. **Allow password-reset links.** Supabase → Authentication → URL Configuration: set Site URL to your Vercel address and add `https://your-address/reset-password` under Redirect URLs. Add your own SMTP sender as well: Supabase's built-in email is only for testing.
7. Sign in as the owner. Add the two branch admins under **Users & Settings**, and the address and phone of each branch under **Branches** (they print on bills).

The database starts empty apart from the two branches and the expense categories. No demo records are included.

## Updating the live database

When a new version changes `supabase/setup.sql`, open the Supabase SQL Editor, paste the whole new file and press **Run**. It only adds what is missing and replaces the functions; existing bikes, sales, payments and users stay as they are.

## Try it on this computer

Needs Node 20 or later. No Supabase account is needed: a local stand-in runs a real Postgres with demo records.

```
npm install
npm run local-db      # terminal 1: database with demo records
npm run dev:local     # terminal 2: the app on http://localhost:4010
```

Demo sign-ins, on this local copy only: `owner / owner-demo-1`, `ghorahi / ghorahi-demo-1`, `tulsipur / tulsipur-demo-1`.

## How the figures are worked out

| Figure | Formula |
| --- | --- |
| Total investment in a bike | purchase price + its repair expenses |
| Gross profit | final price after discount - total investment |
| Net profit | gross profit - sale costs - operating expenses |

Owner withdrawals are never counted as an expense in net profit. The dashboard's "Total Expenses" card does include them, as drawn in the approved design; its info button shows the split.

## How it is protected

- The browser can only read tables. Every change goes through a database function (`ml_*`) that checks the role, the branch and the money.
- Row-level security limits branch admins to their own branch. Documents are in a private bucket and open through short-lived links.
- Nobody can change their own role or branch. Ten wrong passwords lock the account for 15 minutes.
- Changes are written to the activity log. Removed expenses and cancelled sales stay on record with a reason.

`npm run test:sql` checks these rules.
