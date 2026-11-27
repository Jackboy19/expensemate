-- ============================================================================
-- ExpenseMate — Migration 003: Supabase Storage Bucket for Expense Receipts
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'expense-receipts',
  'expense-receipts',
  false,
  5242880, -- 5 MB max file size
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO NOTHING;

-- Path convention: <group_id>/<user_id>/<timestamp>_<filename>
DROP POLICY IF EXISTS "receipts_select_group_members" ON storage.objects;
CREATE POLICY "receipts_select_group_members"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'expense-receipts'
    AND public.is_active_group_member(((storage.foldername(name))[1])::uuid)
  );

DROP POLICY IF EXISTS "receipts_insert_group_members" ON storage.objects;
CREATE POLICY "receipts_insert_group_members"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'expense-receipts'
    AND public.is_active_group_member(((storage.foldername(name))[1])::uuid)
  );

DROP POLICY IF EXISTS "receipts_delete_group_members" ON storage.objects;
CREATE POLICY "receipts_delete_group_members"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'expense-receipts'
    AND public.is_active_group_member(((storage.foldername(name))[1])::uuid)
  );
