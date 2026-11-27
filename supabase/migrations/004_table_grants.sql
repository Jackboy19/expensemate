-- ============================================================================
-- ExpenseMate — Migration 004: Role Grants for Authenticated Users (with RLS)
-- ============================================================================
-- Required when tables are created via SQL Editor so PostgREST allows
-- authenticated sessions to access tables (still strictly governed by RLS).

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
