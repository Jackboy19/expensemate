-- ============================================================================
-- ExpenseMate — Migration 005: Fix generate_invite_code() Extension Search Path
-- ============================================================================
-- Supabase installs pgcrypto in the `extensions` schema. Adding `extensions`
-- to `search_path` ensures `gen_random_bytes(6)` resolves cleanly.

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
