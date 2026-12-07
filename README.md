# Payroll (demo)
Run: `npm install` then `npm run dev`, open http://localhost:3000.
Sign in by choosing a user. Data is kept in `data.json` (created on first run; delete it to reset).
Before real use: replace the user picker with real authentication, move `data.json` to a database, and use the real ABSA file layout and real UIF/provident rates.

## Roster and leave
- **Roster** (`/roster`): choose a site first, then plan its weekly day/night/off/leave grid with cover per day and copy-last-week. Only coordinators can edit; the payroll administrator can view it and asks for leave on the Leave page. Public holidays and Sundays are highlighted.
- **Leave** (`/leave`): annual, sick, family and unpaid leave with balances, requests from coordinators, approval by the administrator, balance adjustments, and cancellation. Approved leave marks the roster. Leave builds up once per locked pay period.

## Management
- **Dashboard** (`/dashboard`): headcount, gross, net, hours approval and pay run status, a "needs attention" list, and a simple table of sites with cost against budget.
- **Budget** (`/budget`): labour cost against site budget and contract value, with margin. The administrator sets the figures.
- **Notifications** (`/notifications` and the bell): in-app messages for submissions, approvals, leave decisions and payments, plus deadline reminders at the top of each page.
- **Audit log** (`/audit`): before and after values, filters by text, user and date, and a CSV download.
- **Settings** (`/settings`): deadlines, shift times, night window, weekly overtime threshold, tolerances, leave accrual, employer UIF and SDL, and public holidays.

## Things to replace before real use
- Rates and rules in Settings are examples. Employer UIF and SDL only affect the cost reports.
- Site coordinates, budgets and contract values are sample values.
- The months before the current one on the dashboard are demo data until real pay runs are locked.
- The pay period is still fixed (see `settings.period`). Starting a new period is not built yet.
- Existing `data.json` files are upgraded automatically on first load.

## Storage (Vercel / Supabase)
Vercel's file system is read-only, so `data.json` cannot be used there. The app stores all data as one JSON row in Supabase.
1. Run `supabase.sql` in the Supabase SQL editor.
2. Set these environment variables in Vercel (and `.env.local` for local use), then redeploy: `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` (server only, never expose it in the browser).
Without them the app falls back to a file (`/tmp` on Vercel), which works but loses data on restart.
