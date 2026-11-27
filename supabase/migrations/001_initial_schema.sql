-- ============================================================================
-- ExpenseMate — Migration 001: Initial Relational Schema, Constraints & Triggers
-- ============================================================================
-- Safe to run on fresh Supabase PostgreSQL instances.
-- All monetary amounts are stored as BIGINT in paise (1 INR = 100 paise)
-- to eliminate floating-point rounding discrepancies.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. PROFILES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) >= 2 AND char_length(trim(full_name)) <= 100),
  usn TEXT NOT NULL CHECK (char_length(trim(usn)) >= 2 AND char_length(trim(usn)) <= 40),
  normalized_usn TEXT NOT NULL,
  avatar_color TEXT NOT NULL DEFAULT '#4f46e5',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enforce strict case-insensitive, whitespace-insensitive USN uniqueness at DB level
ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_normalized_usn_key;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_normalized_usn_key UNIQUE (normalized_usn);

CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_normalized_usn_upper
  ON public.profiles (upper(regexp_replace(usn, '\s+', '', 'g')));

-- ----------------------------------------------------------------------------
-- 2. GROUPS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2 AND char_length(trim(name)) <= 80),
  description TEXT NOT NULL DEFAULT '',
  currency TEXT NOT NULL DEFAULT 'INR' CHECK (currency IN ('INR', 'USD', 'EUR', 'GBP')),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  monthly_budget_paise BIGINT NULL CHECK (monthly_budget_paise IS NULL OR monthly_budget_paise > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_groups_owner_id ON public.groups(owner_id);

-- ----------------------------------------------------------------------------
-- 3. GROUP MEMBERS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.group_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'member')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'left', 'removed')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  left_at TIMESTAMPTZ NULL,
  removed_by UUID NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (group_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_group_members_user_status ON public.group_members(user_id, status);
CREATE INDEX IF NOT EXISTS idx_group_members_group_status ON public.group_members(group_id, status);

-- ----------------------------------------------------------------------------
-- 4. GROUP INVITATIONS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.group_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  code TEXT NOT NULL UNIQUE,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  uses_count INTEGER NOT NULL DEFAULT 0 CHECK (uses_count >= 0),
  expires_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_group_invitations_group_active
  ON public.group_invitations(group_id, is_active);

-- ----------------------------------------------------------------------------
-- 5. EXPENSES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 1 AND char_length(trim(title)) <= 120),
  description TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
  paid_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
  category TEXT NOT NULL DEFAULT 'Others' CHECK (
    category IN (
      'Food', 'Travel', 'Shopping', 'Accommodation',
      'Entertainment', 'Bills', 'Groceries', 'Education',
      'Healthcare', 'Others'
    )
  ),
  split_method TEXT NOT NULL DEFAULT 'equal' CHECK (split_method IN ('equal', 'unequal', 'percentage')),
  receipt_path TEXT NULL,
  is_recurring BOOLEAN NOT NULL DEFAULT false,
  recurrence_interval TEXT NULL CHECK (recurrence_interval IS NULL OR recurrence_interval IN ('weekly', 'monthly')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_expenses_group_date ON public.expenses(group_id, expense_date DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_expenses_paid_by ON public.expenses(paid_by);
CREATE INDEX IF NOT EXISTS idx_expenses_category ON public.expenses(group_id, category);

-- ----------------------------------------------------------------------------
-- 6. EXPENSE SPLITS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.expense_splits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_id UUID NOT NULL REFERENCES public.expenses(id) ON DELETE CASCADE,
  group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  share_paise BIGINT NOT NULL CHECK (share_paise >= 0),
  percentage NUMERIC(7, 4) NULL CHECK (percentage IS NULL OR (percentage >= 0 AND percentage <= 100)),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (expense_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_expense_splits_group_user ON public.expense_splits(group_id, user_id);
CREATE INDEX IF NOT EXISTS idx_expense_splits_expense ON public.expense_splits(expense_id);

-- ----------------------------------------------------------------------------
-- 7. EXPENSE COMMENTS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.expense_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_id UUID NOT NULL REFERENCES public.expenses(id) ON DELETE CASCADE,
  group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  content TEXT NOT NULL CHECK (char_length(trim(content)) >= 1 AND char_length(trim(content)) <= 500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_expense_comments_expense ON public.expense_comments(expense_id, created_at ASC);

-- ----------------------------------------------------------------------------
-- 8. SETTLEMENTS (AUDITABLE, NO SILENT DELETE)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.settlements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  payer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  receiver_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
  settlement_date DATE NOT NULL DEFAULT CURRENT_DATE,
  note TEXT NOT NULL DEFAULT '',
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  is_reversed BOOLEAN NOT NULL DEFAULT false,
  reversed_at TIMESTAMPTZ NULL,
  reversed_by UUID NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  reversal_reason TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (payer_id <> receiver_id)
);

CREATE INDEX IF NOT EXISTS idx_settlements_group_date ON public.settlements(group_id, settlement_date DESC, created_at DESC);

-- ----------------------------------------------------------------------------
-- 9. ACTIVITY LOGS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  actor_id UUID NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  action_type TEXT NOT NULL,
  summary TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_group_created ON public.activity_logs(group_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 10. NOTIFICATIONS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  group_id UUID NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'info' CHECK (type IN ('info', 'expense', 'settlement', 'group', 'warning')),
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_read_created ON public.notifications(user_id, is_read, created_at DESC);

-- ----------------------------------------------------------------------------
-- UPDATED_AT TRIGGER HELPER
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_groups_updated_at ON public.groups;
CREATE TRIGGER trg_groups_updated_at BEFORE UPDATE ON public.groups
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_group_members_updated_at ON public.group_members;
CREATE TRIGGER trg_group_members_updated_at BEFORE UPDATE ON public.group_members
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_expenses_updated_at ON public.expenses;
CREATE TRIGGER trg_expenses_updated_at BEFORE UPDATE ON public.expenses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_settlements_updated_at ON public.settlements;
CREATE TRIGGER trg_settlements_updated_at BEFORE UPDATE ON public.settlements
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- ATOMIC PROFILE CREATION TRIGGER ON AUTH.USERS
-- Guarantees that no authenticated user exists without a profile, and
-- prevents race-condition duplicate USN registration at the database level.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_full_name TEXT;
  v_raw_usn TEXT;
  v_normalized_usn TEXT;
  v_colors TEXT[] := ARRAY['#4f46e5', '#7c3aed', '#0284c7', '#059669', '#d97706', '#dc2626', '#0d9488'];
  v_color TEXT;
BEGIN
  v_full_name := trim(coalesce(NEW.raw_user_meta_data->>'full_name', ''));
  v_raw_usn := trim(coalesce(NEW.raw_user_meta_data->>'usn', ''));
  v_normalized_usn := upper(regexp_replace(v_raw_usn, '\s+', '', 'g'));

  IF char_length(v_full_name) < 2 THEN
    RAISE EXCEPTION 'Full name must be at least 2 characters.' USING ERRCODE = '22023';
  END IF;

  IF char_length(v_normalized_usn) < 2 THEN
    RAISE EXCEPTION 'USN must be at least 2 characters.' USING ERRCODE = '22023';
  END IF;

  v_color := v_colors[1 + (abs(hashtext(NEW.id::text)) % array_length(v_colors, 1))];

  INSERT INTO public.profiles (id, full_name, usn, normalized_usn, avatar_color)
  VALUES (NEW.id, v_full_name, v_normalized_usn, v_normalized_usn, v_color);

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
