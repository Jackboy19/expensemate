-- ============================================================================
-- ExpenseMate — Migration 002: Row Level Security (RLS) & Secure RPC Functions
-- ============================================================================

-- ----------------------------------------------------------------------------
-- MEMBERSHIP & OWNERSHIP SECURITY HELPERS
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_active_group_member(p_group_id UUID, p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.group_members gm
    WHERE gm.group_id = p_group_id
      AND gm.user_id = p_user_id
      AND gm.status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_any_group_member(p_group_id UUID, p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.group_members gm
    WHERE gm.group_id = p_group_id
      AND gm.user_id = p_user_id
  );
$$;

CREATE OR REPLACE FUNCTION public.is_group_owner(p_group_id UUID, p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.groups g
    WHERE g.id = p_group_id
      AND g.owner_id = p_user_id
  );
$$;

-- Helper to generate cryptographically random invitation codes like EXM-7K9P2Q
CREATE OR REPLACE FUNCTION public.generate_invite_code()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_chars CONSTANT TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code TEXT;
  v_bytes BYTEA;
  i INTEGER;
BEGIN
  LOOP
    v_bytes := gen_random_bytes(6);
    v_code := 'EXM-';
    FOR i IN 0..5 LOOP
      v_code := v_code || substr(v_chars, (get_byte(v_bytes, i) % length(v_chars)) + 1, 1);
    END LOOP;
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.group_invitations WHERE code = v_code);
  END LOOP;
  RETURN v_code;
END;
$$;

-- ----------------------------------------------------------------------------
-- ENABLE RLS ON ALL TABLES
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_splits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- RLS POLICIES: PROFILES
-- Users can always read/update their own profile, and can read profiles ONLY
-- of users who share at least one group with them (to display names & USNs).
-- Users cannot change their USN or identity to someone else's.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "profiles_select_own_or_shared_group" ON public.profiles;
CREATE POLICY "profiles_select_own_or_shared_group"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (
    id = auth.uid()
    OR EXISTS (
      SELECT 1
      FROM public.group_members gm1
      JOIN public.group_members gm2 ON gm1.group_id = gm2.group_id
      WHERE gm1.user_id = auth.uid()
        AND gm1.status = 'active'
        AND gm2.user_id = profiles.id
    )
  );

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid()
    AND normalized_usn = (SELECT p.normalized_usn FROM public.profiles p WHERE p.id = auth.uid())
  );

-- ----------------------------------------------------------------------------
-- RLS POLICIES: GROUPS
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "groups_select_active_members" ON public.groups;
CREATE POLICY "groups_select_active_members"
  ON public.groups FOR SELECT
  TO authenticated
  USING (public.is_active_group_member(id));

DROP POLICY IF EXISTS "groups_update_owner_only" ON public.groups;
CREATE POLICY "groups_update_owner_only"
  ON public.groups FOR UPDATE
  TO authenticated
  USING (public.is_group_owner(id))
  WITH CHECK (public.is_group_owner(id));

DROP POLICY IF EXISTS "groups_delete_owner_only" ON public.groups;
CREATE POLICY "groups_delete_owner_only"
  ON public.groups FOR DELETE
  TO authenticated
  USING (public.is_group_owner(id));

-- ----------------------------------------------------------------------------
-- RLS POLICIES: GROUP MEMBERS
-- Active members can view all member records (including former members so
-- historical expenses remain understandable). Mutations happen via RPCs.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "group_members_select_active_group_members" ON public.group_members;
CREATE POLICY "group_members_select_active_group_members"
  ON public.group_members FOR SELECT
  TO authenticated
  USING (public.is_active_group_member(group_id));

-- ----------------------------------------------------------------------------
-- RLS POLICIES: GROUP INVITATIONS
-- Active members can view active invitation codes for their groups.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "group_invitations_select_active_members" ON public.group_invitations;
CREATE POLICY "group_invitations_select_active_members"
  ON public.group_invitations FOR SELECT
  TO authenticated
  USING (public.is_active_group_member(group_id));

-- ----------------------------------------------------------------------------
-- RLS POLICIES: EXPENSES
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "expenses_select_active_members" ON public.expenses;
CREATE POLICY "expenses_select_active_members"
  ON public.expenses FOR SELECT
  TO authenticated
  USING (public.is_active_group_member(group_id));

DROP POLICY IF EXISTS "expenses_delete_active_members" ON public.expenses;
CREATE POLICY "expenses_delete_active_members"
  ON public.expenses FOR DELETE
  TO authenticated
  USING (public.is_active_group_member(group_id));

-- ----------------------------------------------------------------------------
-- RLS POLICIES: EXPENSE SPLITS
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "expense_splits_select_active_members" ON public.expense_splits;
CREATE POLICY "expense_splits_select_active_members"
  ON public.expense_splits FOR SELECT
  TO authenticated
  USING (public.is_active_group_member(group_id));

-- ----------------------------------------------------------------------------
-- RLS POLICIES: EXPENSE COMMENTS
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "expense_comments_select_active_members" ON public.expense_comments;
CREATE POLICY "expense_comments_select_active_members"
  ON public.expense_comments FOR SELECT
  TO authenticated
  USING (public.is_active_group_member(group_id));

DROP POLICY IF EXISTS "expense_comments_insert_active_members" ON public.expense_comments;
CREATE POLICY "expense_comments_insert_active_members"
  ON public.expense_comments FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND public.is_active_group_member(group_id)
  );

DROP POLICY IF EXISTS "expense_comments_delete_own_or_owner" ON public.expense_comments;
CREATE POLICY "expense_comments_delete_own_or_owner"
  ON public.expense_comments FOR DELETE
  TO authenticated
  USING (
    public.is_active_group_member(group_id)
    AND (user_id = auth.uid() OR public.is_group_owner(group_id))
  );

-- ----------------------------------------------------------------------------
-- RLS POLICIES: SETTLEMENTS
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "settlements_select_active_members" ON public.settlements;
CREATE POLICY "settlements_select_active_members"
  ON public.settlements FOR SELECT
  TO authenticated
  USING (public.is_active_group_member(group_id));

-- ----------------------------------------------------------------------------
-- RLS POLICIES: ACTIVITY LOGS
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "activity_logs_select_active_members" ON public.activity_logs;
CREATE POLICY "activity_logs_select_active_members"
  ON public.activity_logs FOR SELECT
  TO authenticated
  USING (public.is_active_group_member(group_id));

-- ----------------------------------------------------------------------------
-- RLS POLICIES: NOTIFICATIONS
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "notifications_select_own" ON public.notifications;
CREATE POLICY "notifications_select_own"
  ON public.notifications FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "notifications_update_own" ON public.notifications;
CREATE POLICY "notifications_update_own"
  ON public.notifications FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "notifications_delete_own" ON public.notifications;
CREATE POLICY "notifications_delete_own"
  ON public.notifications FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- ============================================================================
-- SECURE RPC FUNCTIONS
-- ============================================================================

-- 1. Check USN availability before registration (callable by anon & authenticated)
CREATE OR REPLACE FUNCTION public.check_usn_available(p_usn TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_norm TEXT;
BEGIN
  v_norm := upper(regexp_replace(coalesce(p_usn, ''), '\s+', '', 'g'));
  IF char_length(v_norm) < 2 THEN
    RETURN false;
  END IF;
  RETURN NOT EXISTS (
    SELECT 1 FROM public.profiles WHERE normalized_usn = v_norm
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.check_usn_available(TEXT) TO anon, authenticated;

-- 2. Create Group + Owner Membership + Initial Invitation Code atomically
CREATE OR REPLACE FUNCTION public.create_group_with_owner(
  p_name TEXT,
  p_description TEXT DEFAULT '',
  p_currency TEXT DEFAULT 'INR',
  p_monthly_budget_paise BIGINT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_group_id UUID;
  v_code TEXT;
  v_clean_name TEXT := trim(coalesce(p_name, ''));
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  IF char_length(v_clean_name) < 2 OR char_length(v_clean_name) > 80 THEN
    RAISE EXCEPTION 'Group name must be between 2 and 80 characters.';
  END IF;

  IF p_monthly_budget_paise IS NOT NULL AND p_monthly_budget_paise <= 0 THEN
    RAISE EXCEPTION 'Monthly budget must be greater than zero.';
  END IF;

  INSERT INTO public.groups (name, description, currency, owner_id, monthly_budget_paise)
  VALUES (v_clean_name, trim(coalesce(p_description, '')), coalesce(p_currency, 'INR'), v_uid, p_monthly_budget_paise)
  RETURNING id INTO v_group_id;

  INSERT INTO public.group_members (group_id, user_id, role, status)
  VALUES (v_group_id, v_uid, 'owner', 'active');

  v_code := public.generate_invite_code();
  INSERT INTO public.group_invitations (group_id, code, created_by, is_active)
  VALUES (v_group_id, v_code, v_uid, true);

  INSERT INTO public.activity_logs (group_id, actor_id, action_type, summary, metadata)
  VALUES (
    v_group_id,
    v_uid,
    'group_created',
    'Created group "' || v_clean_name || '"',
    jsonb_build_object('invite_code', v_code)
  );

  RETURN jsonb_build_object(
    'group_id', v_group_id,
    'invite_code', v_code
  );
END;
$$;

-- 3. Preview group details from an invitation code (server-side validation)
CREATE OR REPLACE FUNCTION public.preview_group_by_invite(p_code TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_norm_code TEXT := upper(regexp_replace(coalesce(p_code, ''), '\s+', '', 'g'));
  v_inv RECORD;
  v_member_count INTEGER;
  v_existing_status TEXT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  SELECT gi.id AS invitation_id, gi.group_id, gi.code, gi.expires_at,
         g.name, g.description, g.currency, g.created_at,
         p.full_name AS owner_name
  INTO v_inv
  FROM public.group_invitations gi
  JOIN public.groups g ON g.id = gi.group_id
  JOIN public.profiles p ON p.id = g.owner_id
  WHERE gi.code = v_norm_code
    AND gi.is_active = true
    AND (gi.expires_at IS NULL OR gi.expires_at > now());

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid or expired invitation code.';
  END IF;

  SELECT count(*) INTO v_member_count
  FROM public.group_members
  WHERE group_id = v_inv.group_id AND status = 'active';

  SELECT status INTO v_existing_status
  FROM public.group_members
  WHERE group_id = v_inv.group_id AND user_id = v_uid;

  RETURN jsonb_build_object(
    'group_id', v_inv.group_id,
    'name', v_inv.name,
    'description', v_inv.description,
    'currency', v_inv.currency,
    'owner_name', v_inv.owner_name,
    'member_count', v_member_count,
    'existing_status', v_existing_status,
    'code', v_inv.code
  );
END;
$$;

-- 4. Join group using invitation code (prevents duplicate active membership, allows rejoin)
CREATE OR REPLACE FUNCTION public.join_group_by_invite(p_code TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_norm_code TEXT := upper(regexp_replace(coalesce(p_code, ''), '\s+', '', 'g'));
  v_inv RECORD;
  v_existing RECORD;
  v_user_name TEXT;
  v_rejoined BOOLEAN := false;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  SELECT gi.id, gi.group_id, g.name AS group_name, g.owner_id
  INTO v_inv
  FROM public.group_invitations gi
  JOIN public.groups g ON g.id = gi.group_id
  WHERE gi.code = v_norm_code
    AND gi.is_active = true
    AND (gi.expires_at IS NULL OR gi.expires_at > now());

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid or expired invitation code.';
  END IF;

  SELECT full_name INTO v_user_name FROM public.profiles WHERE id = v_uid;

  SELECT id, status INTO v_existing
  FROM public.group_members
  WHERE group_id = v_inv.group_id AND user_id = v_uid;

  IF FOUND THEN
    IF v_existing.status = 'active' THEN
      RAISE EXCEPTION 'You are already an active member of this group.';
    END IF;

    UPDATE public.group_members
    SET status = 'active',
        role = 'member',
        joined_at = now(),
        left_at = NULL,
        removed_by = NULL
    WHERE id = v_existing.id;
    v_rejoined := true;
  ELSE
    INSERT INTO public.group_members (group_id, user_id, role, status)
    VALUES (v_inv.group_id, v_uid, 'member', 'active');
  END IF;

  UPDATE public.group_invitations
  SET uses_count = uses_count + 1
  WHERE id = v_inv.id;

  INSERT INTO public.activity_logs (group_id, actor_id, action_type, summary)
  VALUES (
    v_inv.group_id,
    v_uid,
    CASE WHEN v_rejoined THEN 'member_rejoined' ELSE 'member_joined' END,
    v_user_name || CASE WHEN v_rejoined THEN ' rejoined the group' ELSE ' joined the group' END
  );

  -- Notify active group members
  INSERT INTO public.notifications (user_id, group_id, title, message, type)
  SELECT gm.user_id,
         v_inv.group_id,
         'Member joined ' || v_inv.group_name,
         v_user_name || CASE WHEN v_rejoined THEN ' rejoined ' ELSE ' joined ' END || v_inv.group_name || '.',
         'group'
  FROM public.group_members gm
  WHERE gm.group_id = v_inv.group_id
    AND gm.status = 'active'
    AND gm.user_id <> v_uid;

  RETURN jsonb_build_object(
    'group_id', v_inv.group_id,
    'group_name', v_inv.group_name,
    'rejoined', v_rejoined
  );
END;
$$;

-- 5. Regenerate Invitation Code (Owner Only)
CREATE OR REPLACE FUNCTION public.regenerate_invite_code(p_group_id UUID)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_code TEXT;
BEGIN
  IF v_uid IS NULL OR NOT public.is_group_owner(p_group_id, v_uid) THEN
    RAISE EXCEPTION 'Only the group owner can regenerate the invitation code.';
  END IF;

  UPDATE public.group_invitations
  SET is_active = false
  WHERE group_id = p_group_id AND is_active = true;

  v_code := public.generate_invite_code();
  INSERT INTO public.group_invitations (group_id, code, created_by, is_active)
  VALUES (p_group_id, v_code, v_uid, true);

  INSERT INTO public.activity_logs (group_id, actor_id, action_type, summary)
  VALUES (p_group_id, v_uid, 'invite_regenerated', 'Generated a new invitation code');

  RETURN v_code;
END;
$$;

-- 6. Remove Group Member (Owner Only, preserves historical records)
CREATE OR REPLACE FUNCTION public.remove_group_member(p_group_id UUID, p_target_user_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_target_name TEXT;
  v_group_name TEXT;
BEGIN
  IF v_uid IS NULL OR NOT public.is_group_owner(p_group_id, v_uid) THEN
    RAISE EXCEPTION 'Only the group owner can remove members.';
  END IF;

  IF p_target_user_id = v_uid THEN
    RAISE EXCEPTION 'Group owner cannot remove themselves. Transfer ownership first.';
  END IF;

  SELECT full_name INTO v_target_name FROM public.profiles WHERE id = p_target_user_id;
  SELECT name INTO v_group_name FROM public.groups WHERE id = p_group_id;

  UPDATE public.group_members
  SET status = 'removed',
      left_at = now(),
      removed_by = v_uid
  WHERE group_id = p_group_id
    AND user_id = p_target_user_id
    AND status = 'active';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Member is not currently active in this group.';
  END IF;

  INSERT INTO public.activity_logs (group_id, actor_id, action_type, summary, metadata)
  VALUES (
    p_group_id,
    v_uid,
    'member_removed',
    'Removed ' || coalesce(v_target_name, 'member') || ' from the group (historical records preserved)',
    jsonb_build_object('target_user_id', p_target_user_id)
  );

  INSERT INTO public.notifications (user_id, group_id, title, message, type)
  VALUES (
    p_target_user_id,
    NULL,
    'Removed from ' || v_group_name,
    'You were removed from "' || v_group_name || '" by the owner. Your past expense records remain preserved.',
    'warning'
  );
END;
$$;

-- 7. Leave Group (Active non-owner member only)
CREATE OR REPLACE FUNCTION public.leave_group(p_group_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_user_name TEXT;
BEGIN
  IF v_uid IS NULL OR NOT public.is_active_group_member(p_group_id, v_uid) THEN
    RAISE EXCEPTION 'You are not an active member of this group.';
  END IF;

  IF public.is_group_owner(p_group_id, v_uid) THEN
    RAISE EXCEPTION 'Group owner must transfer ownership before leaving the group.';
  END IF;

  SELECT full_name INTO v_user_name FROM public.profiles WHERE id = v_uid;

  UPDATE public.group_members
  SET status = 'left',
      left_at = now()
  WHERE group_id = p_group_id
    AND user_id = v_uid
    AND status = 'active';

  INSERT INTO public.activity_logs (group_id, actor_id, action_type, summary)
  VALUES (
    p_group_id,
    v_uid,
    'member_left',
    coalesce(v_user_name, 'Member') || ' left the group (historical records preserved)'
  );
END;
$$;

-- 8. Transfer Ownership (Owner Only -> Active Member)
CREATE OR REPLACE FUNCTION public.transfer_group_ownership(p_group_id UUID, p_new_owner_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_new_owner_name TEXT;
  v_group_name TEXT;
BEGIN
  IF v_uid IS NULL OR NOT public.is_group_owner(p_group_id, v_uid) THEN
    RAISE EXCEPTION 'Only the current owner can transfer group ownership.';
  END IF;

  IF p_new_owner_id = v_uid THEN
    RAISE EXCEPTION 'You are already the owner of this group.';
  END IF;

  IF NOT public.is_active_group_member(p_group_id, p_new_owner_id) THEN
    RAISE EXCEPTION 'Ownership can only be transferred to an active group member.';
  END IF;

  SELECT full_name INTO v_new_owner_name FROM public.profiles WHERE id = p_new_owner_id;
  SELECT name INTO v_group_name FROM public.groups WHERE id = p_group_id;

  UPDATE public.groups
  SET owner_id = p_new_owner_id
  WHERE id = p_group_id;

  UPDATE public.group_members
  SET role = 'member'
  WHERE group_id = p_group_id AND user_id = v_uid;

  UPDATE public.group_members
  SET role = 'owner'
  WHERE group_id = p_group_id AND user_id = p_new_owner_id;

  INSERT INTO public.activity_logs (group_id, actor_id, action_type, summary, metadata)
  VALUES (
    p_group_id,
    v_uid,
    'ownership_transferred',
    'Transferred group ownership to ' || v_new_owner_name,
    jsonb_build_object('new_owner_id', p_new_owner_id)
  );

  INSERT INTO public.notifications (user_id, group_id, title, message, type)
  VALUES (
    p_new_owner_id,
    p_group_id,
    'You are now the owner of ' || v_group_name,
    'Group ownership of "' || v_group_name || '" has been transferred to you.',
    'group'
  );
END;
$$;

-- 9. Create Expense with Splits Atomically (Active Member Only)
-- p_splits format: [{"user_id": "...", "share_paise": 33334, "percentage": 33.34}, ...]
CREATE OR REPLACE FUNCTION public.create_expense_with_splits(
  p_group_id UUID,
  p_title TEXT,
  p_amount_paise BIGINT,
  p_paid_by UUID,
  p_expense_date DATE,
  p_category TEXT,
  p_description TEXT,
  p_notes TEXT,
  p_split_method TEXT,
  p_splits JSONB,
  p_receipt_path TEXT DEFAULT NULL,
  p_is_recurring BOOLEAN DEFAULT false,
  p_recurrence_interval TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_expense_id UUID;
  v_split_sum BIGINT := 0;
  v_item JSONB;
  v_participant_id UUID;
  v_share BIGINT;
  v_pct NUMERIC(7,4);
  v_group_name TEXT;
  v_budget BIGINT;
  v_month_total BIGINT;
  v_payer_name TEXT;
BEGIN
  IF v_uid IS NULL OR NOT public.is_active_group_member(p_group_id, v_uid) THEN
    RAISE EXCEPTION 'Only active group members can add expenses.';
  END IF;

  IF p_amount_paise IS NULL OR p_amount_paise <= 0 THEN
    RAISE EXCEPTION 'Expense amount must be greater than zero.';
  END IF;

  IF NOT public.is_any_group_member(p_group_id, p_paid_by) THEN
    RAISE EXCEPTION 'The payer must be a member of this group.';
  END IF;

  IF jsonb_typeof(p_splits) <> 'array' OR jsonb_array_length(p_splits) = 0 THEN
    RAISE EXCEPTION 'At least one participant split is required.';
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_splits) LOOP
    v_participant_id := (v_item->>'user_id')::UUID;
    v_share := (v_item->>'share_paise')::BIGINT;
    IF NOT public.is_any_group_member(p_group_id, v_participant_id) THEN
      RAISE EXCEPTION 'All split participants must belong to the group.';
    END IF;
    IF v_share < 0 THEN
      RAISE EXCEPTION 'Participant share cannot be negative.';
    END IF;
    v_split_sum := v_split_sum + v_share;
  END LOOP;

  IF v_split_sum <> p_amount_paise THEN
    RAISE EXCEPTION 'Split shares (% paise) must equal total expense amount (% paise).', v_split_sum, p_amount_paise;
  END IF;

  INSERT INTO public.expenses (
    group_id, title, description, notes, amount_paise, paid_by, created_by,
    expense_date, category, split_method, receipt_path, is_recurring, recurrence_interval
  )
  VALUES (
    p_group_id, trim(p_title), trim(coalesce(p_description, '')), trim(coalesce(p_notes, '')),
    p_amount_paise, p_paid_by, v_uid, coalesce(p_expense_date, CURRENT_DATE),
    p_category, p_split_method, p_receipt_path, coalesce(p_is_recurring, false),
    CASE WHEN coalesce(p_is_recurring, false) THEN p_recurrence_interval ELSE NULL END
  )
  RETURNING id INTO v_expense_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_splits) LOOP
    v_participant_id := (v_item->>'user_id')::UUID;
    v_share := (v_item->>'share_paise')::BIGINT;
    v_pct := CASE WHEN v_item ? 'percentage' AND v_item->>'percentage' IS NOT NULL
                  THEN (v_item->>'percentage')::NUMERIC(7,4)
                  ELSE NULL END;
    INSERT INTO public.expense_splits (expense_id, group_id, user_id, share_paise, percentage)
    VALUES (v_expense_id, p_group_id, v_participant_id, v_share, v_pct);
  END LOOP;

  SELECT name, monthly_budget_paise INTO v_group_name, v_budget FROM public.groups WHERE id = p_group_id;
  SELECT full_name INTO v_payer_name FROM public.profiles WHERE id = p_paid_by;

  INSERT INTO public.activity_logs (group_id, actor_id, action_type, summary, metadata)
  VALUES (
    p_group_id,
    v_uid,
    'expense_added',
    'Added expense "' || trim(p_title) || '" (' || to_char(p_amount_paise / 100.0, 'FM999999990.00') || ')',
    jsonb_build_object('expense_id', v_expense_id, 'amount_paise', p_amount_paise, 'category', p_category)
  );

  -- Notify active participants except the creator
  INSERT INTO public.notifications (user_id, group_id, title, message, type)
  SELECT DISTINCT gm.user_id,
         p_group_id,
         'New expense in ' || v_group_name,
         coalesce(v_payer_name, 'Someone') || ' paid for "' || trim(p_title) || '".',
         'expense'
  FROM public.group_members gm
  WHERE gm.group_id = p_group_id
    AND gm.status = 'active'
    AND gm.user_id <> v_uid;

  -- Budget threshold check
  IF v_budget IS NOT NULL THEN
    SELECT coalesce(sum(amount_paise), 0) INTO v_month_total
    FROM public.expenses
    WHERE group_id = p_group_id
      AND date_trunc('month', expense_date) = date_trunc('month', coalesce(p_expense_date, CURRENT_DATE));

    IF v_month_total > v_budget THEN
      INSERT INTO public.notifications (user_id, group_id, title, message, type)
      SELECT gm.user_id,
             p_group_id,
             'Budget alert: ' || v_group_name,
             'Monthly spending in "' || v_group_name || '" has exceeded the configured budget limit.',
             'warning'
      FROM public.group_members gm
      WHERE gm.group_id = p_group_id
        AND gm.status = 'active';
    END IF;
  END IF;

  RETURN v_expense_id;
END;
$$;

-- 10. Update Expense with Splits Atomically (Active Member Only)
CREATE OR REPLACE FUNCTION public.update_expense_with_splits(
  p_expense_id UUID,
  p_title TEXT,
  p_amount_paise BIGINT,
  p_paid_by UUID,
  p_expense_date DATE,
  p_category TEXT,
  p_description TEXT,
  p_notes TEXT,
  p_split_method TEXT,
  p_splits JSONB,
  p_receipt_path TEXT DEFAULT NULL,
  p_is_recurring BOOLEAN DEFAULT false,
  p_recurrence_interval TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_group_id UUID;
  v_split_sum BIGINT := 0;
  v_item JSONB;
  v_participant_id UUID;
  v_share BIGINT;
  v_pct NUMERIC(7,4);
BEGIN
  SELECT group_id INTO v_group_id FROM public.expenses WHERE id = p_expense_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Expense not found.';
  END IF;

  IF v_uid IS NULL OR NOT public.is_active_group_member(v_group_id, v_uid) THEN
    RAISE EXCEPTION 'Only active group members can edit expenses.';
  END IF;

  IF p_amount_paise IS NULL OR p_amount_paise <= 0 THEN
    RAISE EXCEPTION 'Expense amount must be greater than zero.';
  END IF;

  IF NOT public.is_any_group_member(v_group_id, p_paid_by) THEN
    RAISE EXCEPTION 'The payer must be a member of this group.';
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_splits) LOOP
    v_participant_id := (v_item->>'user_id')::UUID;
    v_share := (v_item->>'share_paise')::BIGINT;
    IF NOT public.is_any_group_member(v_group_id, v_participant_id) THEN
      RAISE EXCEPTION 'All split participants must belong to the group.';
    END IF;
    IF v_share < 0 THEN
      RAISE EXCEPTION 'Participant share cannot be negative.';
    END IF;
    v_split_sum := v_split_sum + v_share;
  END LOOP;

  IF v_split_sum <> p_amount_paise THEN
    RAISE EXCEPTION 'Split shares (% paise) must equal total expense amount (% paise).', v_split_sum, p_amount_paise;
  END IF;

  UPDATE public.expenses
  SET title = trim(p_title),
      description = trim(coalesce(p_description, '')),
      notes = trim(coalesce(p_notes, '')),
      amount_paise = p_amount_paise,
      paid_by = p_paid_by,
      expense_date = coalesce(p_expense_date, expense_date),
      category = p_category,
      split_method = p_split_method,
      receipt_path = coalesce(p_receipt_path, receipt_path),
      is_recurring = coalesce(p_is_recurring, false),
      recurrence_interval = CASE WHEN coalesce(p_is_recurring, false) THEN p_recurrence_interval ELSE NULL END
  WHERE id = p_expense_id;

  DELETE FROM public.expense_splits WHERE expense_id = p_expense_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_splits) LOOP
    v_participant_id := (v_item->>'user_id')::UUID;
    v_share := (v_item->>'share_paise')::BIGINT;
    v_pct := CASE WHEN v_item ? 'percentage' AND v_item->>'percentage' IS NOT NULL
                  THEN (v_item->>'percentage')::NUMERIC(7,4)
                  ELSE NULL END;
    INSERT INTO public.expense_splits (expense_id, group_id, user_id, share_paise, percentage)
    VALUES (p_expense_id, v_group_id, v_participant_id, v_share, v_pct);
  END LOOP;

  INSERT INTO public.activity_logs (group_id, actor_id, action_type, summary, metadata)
  VALUES (
    v_group_id,
    v_uid,
    'expense_updated',
    'Updated expense "' || trim(p_title) || '"',
    jsonb_build_object('expense_id', p_expense_id, 'amount_paise', p_amount_paise)
  );
END;
$$;

-- 11. Delete Expense with Activity Log
CREATE OR REPLACE FUNCTION public.delete_expense_with_log(p_expense_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_exp RECORD;
BEGIN
  SELECT id, group_id, title, amount_paise INTO v_exp FROM public.expenses WHERE id = p_expense_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Expense not found.';
  END IF;

  IF v_uid IS NULL OR NOT public.is_active_group_member(v_exp.group_id, v_uid) THEN
    RAISE EXCEPTION 'Only active group members can delete expenses.';
  END IF;

  DELETE FROM public.expenses WHERE id = p_expense_id;

  INSERT INTO public.activity_logs (group_id, actor_id, action_type, summary, metadata)
  VALUES (
    v_exp.group_id,
    v_uid,
    'expense_deleted',
    'Deleted expense "' || v_exp.title || '"',
    jsonb_build_object('amount_paise', v_exp.amount_paise)
  );
END;
$$;

-- 12. Record Settlement Atomically
CREATE OR REPLACE FUNCTION public.record_settlement(
  p_group_id UUID,
  p_payer_id UUID,
  p_receiver_id UUID,
  p_amount_paise BIGINT,
  p_settlement_date DATE DEFAULT CURRENT_DATE,
  p_note TEXT DEFAULT ''
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_settlement_id UUID;
  v_payer_name TEXT;
  v_receiver_name TEXT;
  v_group_name TEXT;
BEGIN
  IF v_uid IS NULL OR NOT public.is_active_group_member(p_group_id, v_uid) THEN
    RAISE EXCEPTION 'Only active group members can record settlements.';
  END IF;

  IF p_payer_id = p_receiver_id THEN
    RAISE EXCEPTION 'Payer and receiver must be different members.';
  END IF;

  IF p_amount_paise IS NULL OR p_amount_paise <= 0 THEN
    RAISE EXCEPTION 'Settlement amount must be greater than zero.';
  END IF;

  IF NOT public.is_any_group_member(p_group_id, p_payer_id)
     OR NOT public.is_any_group_member(p_group_id, p_receiver_id) THEN
    RAISE EXCEPTION 'Both payer and receiver must be participants of this group.';
  END IF;

  INSERT INTO public.settlements (
    group_id, payer_id, receiver_id, amount_paise, settlement_date, note, created_by
  )
  VALUES (
    p_group_id, p_payer_id, p_receiver_id, p_amount_paise,
    coalesce(p_settlement_date, CURRENT_DATE), trim(coalesce(p_note, '')), v_uid
  )
  RETURNING id INTO v_settlement_id;

  SELECT full_name INTO v_payer_name FROM public.profiles WHERE id = p_payer_id;
  SELECT full_name INTO v_receiver_name FROM public.profiles WHERE id = p_receiver_id;
  SELECT name INTO v_group_name FROM public.groups WHERE id = p_group_id;

  INSERT INTO public.activity_logs (group_id, actor_id, action_type, summary, metadata)
  VALUES (
    p_group_id,
    v_uid,
    'settlement_recorded',
    v_payer_name || ' paid ' || v_receiver_name || ' (' || to_char(p_amount_paise / 100.0, 'FM999999990.00') || ')',
    jsonb_build_object('settlement_id', v_settlement_id, 'amount_paise', p_amount_paise)
  );

  INSERT INTO public.notifications (user_id, group_id, title, message, type)
  SELECT DISTINCT target_id,
         p_group_id,
         'Payment recorded in ' || v_group_name,
         v_payer_name || ' recorded a payment to ' || v_receiver_name || '.',
         'settlement'
  FROM unnest(ARRAY[p_payer_id, p_receiver_id]) AS target_id
  WHERE target_id <> v_uid;

  RETURN v_settlement_id;
END;
$$;

-- 13. Reverse Settlement (Auditable, never deletes silently)
CREATE OR REPLACE FUNCTION public.reverse_settlement(
  p_settlement_id UUID,
  p_reason TEXT DEFAULT 'Reversed by member'
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_st RECORD;
  v_payer_name TEXT;
  v_receiver_name TEXT;
BEGIN
  SELECT * INTO v_st FROM public.settlements WHERE id = p_settlement_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Settlement record not found.';
  END IF;

  IF v_uid IS NULL OR NOT public.is_active_group_member(v_st.group_id, v_uid) THEN
    RAISE EXCEPTION 'Only active group members can reverse settlements.';
  END IF;

  IF v_st.is_reversed THEN
    RAISE EXCEPTION 'This settlement has already been reversed.';
  END IF;

  UPDATE public.settlements
  SET is_reversed = true,
      reversed_at = now(),
      reversed_by = v_uid,
      reversal_reason = trim(coalesce(NULLIF(p_reason, ''), 'Marked as reversed'))
  WHERE id = p_settlement_id;

  SELECT full_name INTO v_payer_name FROM public.profiles WHERE id = v_st.payer_id;
  SELECT full_name INTO v_receiver_name FROM public.profiles WHERE id = v_st.receiver_id;

  INSERT INTO public.activity_logs (group_id, actor_id, action_type, summary, metadata)
  VALUES (
    v_st.group_id,
    v_uid,
    'settlement_reversed',
    'Reversed settlement: ' || v_payer_name || ' -> ' || v_receiver_name,
    jsonb_build_object('settlement_id', p_settlement_id, 'reason', p_reason)
  );
END;
$$;

-- 14. Update Group Details (Owner Only)
CREATE OR REPLACE FUNCTION public.update_group_details(
  p_group_id UUID,
  p_name TEXT,
  p_description TEXT DEFAULT '',
  p_monthly_budget_paise BIGINT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_clean_name TEXT := trim(coalesce(p_name, ''));
BEGIN
  IF v_uid IS NULL OR NOT public.is_group_owner(p_group_id, v_uid) THEN
    RAISE EXCEPTION 'Only the group owner can update group settings.';
  END IF;

  IF char_length(v_clean_name) < 2 OR char_length(v_clean_name) > 80 THEN
    RAISE EXCEPTION 'Group name must be between 2 and 80 characters.';
  END IF;

  IF p_monthly_budget_paise IS NOT NULL AND p_monthly_budget_paise <= 0 THEN
    RAISE EXCEPTION 'Monthly budget must be greater than zero.';
  END IF;

  UPDATE public.groups
  SET name = v_clean_name,
      description = trim(coalesce(p_description, '')),
      monthly_budget_paise = p_monthly_budget_paise
  WHERE id = p_group_id;

  INSERT INTO public.activity_logs (group_id, actor_id, action_type, summary)
  VALUES (p_group_id, v_uid, 'group_updated', 'Updated group settings for "' || v_clean_name || '"');
END;
$$;

-- Grant execute permissions on all RPCs to authenticated users
GRANT EXECUTE ON FUNCTION public.create_group_with_owner(TEXT, TEXT, TEXT, BIGINT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.preview_group_by_invite(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.join_group_by_invite(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.regenerate_invite_code(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.remove_group_member(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.leave_group(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.transfer_group_ownership(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_group_details(UUID, TEXT, TEXT, BIGINT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_expense_with_splits(UUID, TEXT, BIGINT, UUID, DATE, TEXT, TEXT, TEXT, TEXT, JSONB, TEXT, BOOLEAN, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_expense_with_splits(UUID, TEXT, BIGINT, UUID, DATE, TEXT, TEXT, TEXT, TEXT, JSONB, TEXT, BOOLEAN, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_expense_with_log(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_settlement(UUID, UUID, UUID, BIGINT, DATE, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reverse_settlement(UUID, TEXT) TO authenticated;

-- Table grants for authenticated users (strictly governed by RLS policies above)
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, UPDATE, DELETE ON public.groups TO authenticated;
GRANT SELECT ON public.group_members TO authenticated;
GRANT SELECT ON public.group_invitations TO authenticated;
GRANT SELECT, DELETE ON public.expenses TO authenticated;
GRANT SELECT ON public.expense_splits TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.expense_comments TO authenticated;
GRANT SELECT ON public.settlements TO authenticated;
GRANT SELECT ON public.activity_logs TO authenticated;
GRANT SELECT, UPDATE, DELETE ON public.notifications TO authenticated;
