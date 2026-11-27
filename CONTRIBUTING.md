# Contributing & GitHub Collaboration Guide

ExpenseMate is structured for parallel development across four team members using feature branches and pull requests.

## Branching Model

- `main` — Production branch (auto-deploys to Vercel Production). Protected; merge via Pull Request only.
- `develop` — Integration branch for testing combined features.
- Feature branches per member:
  - `feature/m1-auth-and-groups` (Member 1)
  - `feature/m2-expense-management` (Member 2)
  - `feature/m3-balances-settlements` (Member 3)
  - `feature/m4-dashboard-analytics` (Member 4)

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
