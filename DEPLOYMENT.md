# Production Deployment Guide (GitHub → Vercel + Supabase)

This guide explains how to publish **ExpenseMate** live on the internet with automatic CI/CD from GitHub to Vercel.

---

## Step 1: Push Source Code to GitHub

1. Create a new repository on GitHub (e.g., `expensemate`).
2. Verify `.env` is ignored (`git status` should NOT show `.env`).
3. Push your code:
   ```bash
   git init
   git add .
   git commit -m "chore: initial ExpenseMate full-stack release"
   git branch -M main
   git remote add origin https://github.com/<your-username>/expensemate.git
   git push -u origin main
   ```

---

## Step 2: Configure Supabase for Production

1. Ensure all three SQL migrations (`001`, `002`, `003`) are applied in Supabase SQL Editor.
2. In **Authentication → Providers → Email**, verify **Confirm email** is **disabled**.
3. In **Authentication → URL Configuration**:
   - Set **Site URL** to your production Vercel URL (e.g., `https://expensemate.vercel.app`).
   - Add **Redirect URLs**:
     - `https://expensemate.vercel.app/**`
     - `https://*-<your-vercel-team>.vercel.app/**` (for Vercel preview branches)
     - `http://localhost:5173/**` (for local development)

---

## Step 3: Deploy on Vercel

1. Go to [vercel.com/new](https://vercel.com/new) and import your GitHub repository.
2. Vercel auto-detects **Vite** (`vercel.json` is already included with SPA rewrites so browser refresh works on `/dashboard`, `/groups/:id`, `/profile`, etc.).
3. Add **Environment Variables** in Vercel Project Settings (for Production, Preview, and Development):
   - `VITE_SUPABASE_URL` = your Supabase Project URL
   - `VITE_SUPABASE_ANON_KEY` = your Supabase Anon Public Key
4. Click **Deploy**.
5. Once deployed:
   - Merging to `main` triggers automatic **Production Deployments**.
   - Opening a PR on any feature branch triggers an automatic **Preview Deployment**.
   - Custom domains can be attached under **Project Settings → Domains** (remember to also add the custom domain to Supabase **Redirect URLs**).

---

## Step 4: Post-Deployment Verification

1. Open the live Vercel URL and register a new user (e.g., `1BY24AI049`).
2. Refresh `/dashboard` and `/groups/<id>` directly to confirm SPA rewrites (`vercel.json`) work without 404s.
3. Open a second browser/incognito window, register a second user, join via invite code, add an expense, and confirm real-time PostgreSQL persistence across devices.
