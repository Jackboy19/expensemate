# ExpenseMate

**Split Expenses. Track Payments. Stay Sorted.**

ExpenseMate is a production-ready, full-stack group expense management platform built for friends, roommates, classmates, families, and teams. Powered by **React + Vite + Tailwind CSS**, **Supabase (PostgreSQL + Auth + Storage + RLS)**, **Recharts**, and **Vercel**.

---

## Key Features

- **USN-Based Authentication (Zero Email UI)**: Register and sign in using **Full Name**, **USN**, and **Password** only. Case-insensitive & whitespace-normalized USN uniqueness is enforced at the database level via `profiles.normalized_usn` and an atomic PostgreSQL trigger.
- **Personal Dashboard**: Real-time totals for active groups, group spending, amounts owed (`YOU PAY`), amounts to receive (`YOU GET`), recent expenses, recent activity, and cross-device sync.
- **Groups & Invitations**: Create groups (default **INR ₹** with Indian number formatting), share cryptographically generated invitation codes (`EXM-XXXXXX`), preview & join groups, regenerate codes, transfer ownership, remove members (preserving history), leave groups, or permanently delete groups.
- **Exact-Paise Expense Management**: Equal, unequal, and percentage splits using integer paise arithmetic (e.g., ₹1,000 among 3 → `₹333.34`, `₹333.33`, `₹333.33`). Includes search, category/payer/date filters, sorting, pagination, receipt uploads, recurring tags, comments, CSV export, and print-friendly reports.
- **Clear Balances & Optimized Settlements**: Human-readable positions (`YOU PAY`, `YOU GET`, `SETTLED`), zero-sum ledger verification, minimum-transfer settlement suggestions, payment recording with overpayment safeguard, and auditable reversals.
- **Analytics & Notifications**: Interactive Recharts visualizations (Category Breakdown & Monthly Trend) driven by live database records, monthly budget alerts, and an in-app notification center.

---

## Project Architecture & 4-Member Team Ownership

Designed for clean collaboration by a 4-student Software Engineering & Project Management (SEPM) team:

| Member | Module Ownership | Key Files |
| :--- | :--- | :--- |
| **Member 1** | Authentication, Profile & Group Management | `src/services/authService.js`, `src/services/groupService.js`, `src/pages/LoginPage.jsx`, `src/pages/RegisterPage.jsx`, `src/pages/ProfilePage.jsx`, `src/components/groups/*` |
| **Member 2** | Expense Management & Splitting | `src/services/expenseService.js`, `src/utils/splitCalculator.js`, `src/components/expenses/*` |
| **Member 3** | Balances & Settlements | `src/services/settlementService.js`, `src/utils/balanceEngine.js`, `src/components/balances/*`, `src/components/settlements/*` |
| **Member 4** | Dashboard, Analytics, Charts & UI Polish | `src/services/analyticsService.js`, `src/pages/DashboardPage.jsx`, `src/pages/GroupWorkspacePage.jsx`, `src/charts/*`, `src/layouts/*` |

---

## Local Setup Guide

### 1. Prerequisites
- Node.js `v20+` (or `v24+`) and npm
- A free [Supabase](https://supabase.com) project

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Supabase Database & Auth

1. Create a new project in the [Supabase Dashboard](https://supabase.com/dashboard).
2. **Disable Email Confirmation (Required for instant USN registration):**
   - Go to **Authentication → Providers → Email**.
   - Toggle **OFF** *"Confirm email"*.
   - Click **Save**.
   *(Why? ExpenseMate maps normalized USNs internally to a synthetic identifier so users never enter or verify an email address.)*
3. **Apply SQL Migrations in Order:**
   - Open **SQL Editor** in your Supabase Dashboard.
   - Run `supabase/migrations/001_initial_schema.sql`
   - Run `supabase/migrations/002_rls_and_functions.sql`
   - Run `supabase/migrations/003_storage_buckets.sql`
   - Run `supabase/migrations/004_table_grants.sql`
   - Run `supabase/migrations/005_fix_invite_code_search_path.sql`

### 4. Configure Environment Variables
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
Fill in your **Supabase Project URL** and **Anon (public) Key** from **Project Settings → API**:
```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-public-key
```
> **Security Note:** Never place your `service_role` key in `.env` or anywhere in frontend code.

### 5. Run Development Server, Tests & Production Build
```bash
npm run dev      # Start local Vite dev server
npm test         # Run Vitest unit & component tests
npm run lint     # Run ESLint
npm run build    # Build production bundle in dist/
```

---

## Documentation Index
- [`CONTRIBUTING.md`](./CONTRIBUTING.md) — GitHub branching, feature branch workflow, and PR review rules
- [`DEPLOYMENT.md`](./DEPLOYMENT.md) — Step-by-step GitHub + Vercel + Supabase production deployment guide
- [`TESTING_CHECKLIST.md`](./TESTING_CHECKLIST.md) — Full functional & security test verification checklist
