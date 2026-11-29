# Contributing & GitHub Collaboration Guide

ExpenseMate is structured for parallel development across four team members using feature branches and pull requests.

## Branching Model

- `main` — Production branch (auto-deploys to Vercel Production). Protected; merge via Pull Request only.
- `develop` — Integration branch for testing combined features.
- Feature branches per member:
  - `main` — Gururaj Reddy ([@Jackboy19](https://github.com/Jackboy19)) — Base Architecture, Database, Auth & Groups
  - `feature/m2-expense-management` — Jyothiradithya J ([@JyothiradithyaJ](https://github.com/JyothiradithyaJ)) — Expense Management & Splitting
  - `feature/m3-balances-settlements` — V Srisudarshan ([@VipparlaSrisudarshan](https://github.com/VipparlaSrisudarshan)) — Balances & Settlements
  - `feature/m4-dashboard-analytics` — Aditya Jamane ([@adityajamane16-bit](https://github.com/adityajamane16-bit)) — Dashboard, Analytics & Charts

## Standard Workflow

1. Sync with latest `main`:
   ```bash
   git checkout main
   git pull origin main
   git checkout -b feature/your-feature-name
   ```
2. Make focused commits following conventional messages:
   - `feat(expenses): add percentage split validation`
   - `fix(auth): normalize whitespace in USN lookup`
   - `docs(readme): update migration steps`
3. Before opening a Pull Request, run:
   ```bash
   npm test
   npm run lint
   npm run build
   ```
4. Never commit `.env` or any Supabase `service_role` key.
5. Open a PR on GitHub targeting `main` (or `develop`), request review from at least one teammate, and verify the Vercel Preview Deployment link passes smoke checks before merging.
