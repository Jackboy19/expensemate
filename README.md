# ExpenseMate

**Split Expenses. Track Payments. Stay Sorted.**

ExpenseMate is a production-ready, full-stack group expense management platform built for friends, roommates, classmates, families, and teams. Powered by **React + Vite + Tailwind CSS**, **Supabase (PostgreSQL + Auth + Storage + RLS)**, **Recharts**, and **Vercel**.

- **Live Web App:** [https://expensemate-flax.vercel.app](https://expensemate-flax.vercel.app)
- **GitHub Repository:** [https://github.com/Jackboy19/expensemate](https://github.com/Jackboy19/expensemate)

---

## Key Features

- **USN-Based Authentication (Zero Email UI)**: Register and sign in using **Full Name**, **USN**, and **Password** only. Case-insensitive & whitespace-normalized USN uniqueness is enforced at the database level via `profiles.normalized_usn` and an atomic PostgreSQL trigger.
- **Personal Dashboard**: Real-time totals for active groups, group spending, amounts owed (`YOU PAY`), amounts to receive (`YOU GET`), recent expenses, recent activity, and cross-device sync.
- **Groups & Invitations**: Create groups (default **INR ₹** with Indian number formatting), share cryptographically generated invitation codes (`EXM-XXXXXX`), preview & join groups, regenerate codes, transfer ownership, remove members (preserving history), leave groups, or permanently delete groups.
- **Exact-Paise Expense Management**: Equal, unequal, and percentage splits using integer paise arithmetic (e.g., ₹1,000 among 3 → `₹333.34`, `₹333.33`, `₹333.33`). Includes search, category/payer/date filters, sorting, pagination, receipt uploads, recurring tags, comments, CSV export, and print-friendly reports.
- **Clear Balances & Optimized Settlements**: Human-readable positions (`YOU PAY`, `YOU GET`, `SETTLED`), zero-sum ledger verification, minimum-transfer settlement suggestions, payment recording with overpayment safeguard, and auditable reversals.
- **Analytics & Notifications**: Interactive Recharts visualizations (Category Breakdown & Monthly Trend) driven by live database records, monthly budget alerts, and an in-app notification center.

---

## Team Members & Contributions

Built collaboratively by a 4-student Software Engineering & Project Management (SEPM) team using feature branches, pull requests, and peer code reviews:

| Role | Name | GitHub Profile | Branch / PR | Module Ownership |
| :--- | :--- | :--- | :--- | :--- |
| **Member 1** | **Gururaj Reddy** | [@Jackboy19](https://github.com/Jackboy19) | `main` (Base & Auth/Groups) | Architecture, Supabase PostgreSQL Schema & RLS, USN Authentication & Group Management |
| **Member 2** | **Jyothiradithya J** | [@JyothiradithyaJ](https://github.com/JyothiradithyaJ) | `feature/m2-expense-management` (PR #1) | Expense Management, Exact-Paise Splitting, Receipt Storage & CSV Export |
| **Member 3** | **V Srisudarshan** | [@VipparlaSrisudarshan](https://github.com/VipparlaSrisudarshan) | `feature/m3-balances-settlements` (PR #2) | Balance Engine, Settlement Optimizer, Payment Recording & Audit Reversals |
| **Member 4** | **Aditya Jamane** | [@adityajamane16-bit](https://github.com/adityajamane16-bit) | `feature/m4-dashboard-analytics` (PR #3) | Personal Dashboard, 6-Tab Group Workspace, Recharts Analytics & Notifications |

### Detailed Breakdown — Who Contributed What

#### 1. Gururaj Reddy ([@Jackboy19](https://github.com/Jackboy19)) — Architecture, Database, Authentication & Group Management
- Designed the relational PostgreSQL schema, Row Level Security (RLS) policies, storage bucket rules, role grants, and `SECURITY DEFINER` RPCs (`supabase/migrations/001`–`005`).
- Built USN-only registration and login without email fields (`src/utils/usn.js`, `src/services/authService.js`, `src/contexts/AuthContext.jsx`, `src/pages/LoginPage.jsx`, `src/pages/RegisterPage.jsx`), including case/space normalization, password strength validation, and login rate-limiting.
- Implemented group creation, cryptographically random `EXM-XXXXXX` invitation codes, code preview/join flow, member management, and reusable UI primitives (`src/services/groupService.js`, `src/components/groups/*`, `src/components/auth/*`, `src/components/common/*`).
- Wrote unit and component tests (`tests/usn.test.js`, `tests/authPages.test.jsx`) and configured Vite, Tailwind CSS, ESLint, and Vercel deployment (`vercel.json`).

#### 2. Jyothiradithya J ([@JyothiradithyaJ](https://github.com/JyothiradithyaJ)) — Expense Management & Splitting
- Built full expense CRUD workflows, search, category/payer/date-range filters, sorting, pagination, expense detail modals, and live expense comments (`src/services/expenseService.js`, `src/components/expenses/*`).
- Implemented exact integer-paise Equal, Unequal, and Percentage split calculators (`src/utils/splitCalculator.js`) preventing floating-point rounding loss (e.g., `₹1,000` among 3 → `₹333.34`, `₹333.33`, `₹333.33`).
- Added receipt attachment uploads to Supabase Storage and CSV/print-friendly expense exports (`src/utils/csvExport.js`).
- Wrote unit tests verifying currency formatting and split accuracy (`tests/currency.test.js`, `tests/splitCalculator.test.js`).

#### 3. V Srisudarshan ([@VipparlaSrisudarshan](https://github.com/VipparlaSrisudarshan)) — Balances & Settlements
- Engineered the zero-sum group balance engine (`src/utils/balanceEngine.js`) calculating `Net balance = Paid − Share + Settlements Paid − Settlements Received`, preserving historical accuracy even when members leave or are removed.
- Implemented the greedy minimum-cash-flow settlement optimizer (`optimizeSettlements`) to minimize the number of payments required to settle a group (`src/components/balances/*`).
- Built settlement payment recording with overpayment safeguards, settlement history search/filtering, CSV export, and auditable reversals (`src/services/settlementService.js`, `src/components/settlements/*`).
- Wrote unit tests verifying zero-sum invariants, former member retention, reversed settlements, and payment suggestions (`tests/balanceEngine.test.js`).

#### 4. Aditya Jamane ([@adityajamane16-bit](https://github.com/adityajamane16-bit)) — Dashboard, Analytics, Charts & UI Integration
- Built the Personal User Dashboard (`src/pages/DashboardPage.jsx`) with live KPI cards (`Total Groups`, `Total Group Expenses`, `You Need to Pay`, `You Will Receive`), group search, recent expenses, and recent activity feed.
- Implemented the 6-tab Group Workspace (`src/pages/GroupWorkspacePage.jsx`, `src/hooks/useGroupWorkspace.js`) integrating Overview, Expenses, Balances, Settlements, Members, and owner-only Manage Group controls (transfer ownership, edit budget/details, delete group).
- Created live database-driven Recharts visualizations for Category Spending and Monthly Spending Trends (`src/charts/*`), in-app Notification Center (`src/components/notifications/NotificationBell.jsx`), analytics aggregations (`src/services/analyticsService.js`), responsive sidebar/mobile navigation (`src/layouts/AppLayout.jsx`), profile settings (`src/pages/ProfilePage.jsx`), and app routing (`src/App.jsx`, `src/main.jsx`).
- Wrote analytics aggregation tests (`tests/analyticsAndExport.test.js`).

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
