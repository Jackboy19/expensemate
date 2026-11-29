import { assertSupabaseConfigured } from '../lib/supabase';
import { toUserFriendlyError } from '../lib/errors';

export async function createExpense({
  groupId,
  title,
  amountPaise,
  paidBy,
  expenseDate,
  category,
  description,
  notes,
  splitMethod,
  splits,
  receiptPath = null,
  isRecurring = false,
  recurrenceInterval = null,
}) {
  const supabase = assertSupabaseConfigured();
  const { data, error } = await supabase.rpc('create_expense_with_splits', {
    p_group_id: groupId,
    p_title: title,
    p_amount_paise: amountPaise,
    p_paid_by: paidBy,
    p_expense_date: expenseDate,
    p_category: category,
    p_description: description || '',
    p_notes: notes || '',
    p_split_method: splitMethod,
    p_splits: splits,
    p_receipt_path: receiptPath,
    p_is_recurring: isRecurring,
    p_recurrence_interval: isRecurring ? recurrenceInterval : null,
  });

  if (error) {
    throw new Error(toUserFriendlyError(error, 'Failed to add expense.'));
  }
  return data;
}

export async function updateExpense({
  expenseId,
  title,
  amountPaise,
  paidBy,
  expenseDate,
  category,
  description,
  notes,
  splitMethod,
  splits,
  receiptPath = null,
  isRecurring = false,
  recurrenceInterval = null,
}) {
  const supabase = assertSupabaseConfigured();
  const { error } = await supabase.rpc('update_expense_with_splits', {
    p_expense_id: expenseId,
    p_title: title,
    p_amount_paise: amountPaise,
    p_paid_by: paidBy,
    p_expense_date: expenseDate,
    p_category: category,
    p_description: description || '',
    p_notes: notes || '',
    p_split_method: splitMethod,
    p_splits: splits,
    p_receipt_path: receiptPath,
    p_is_recurring: isRecurring,
    p_recurrence_interval: isRecurring ? recurrenceInterval : null,
  });

  if (error) {
    throw new Error(toUserFriendlyError(error, 'Failed to update expense.'));
  }
}

export async function deleteExpense(expenseId) {
  const supabase = assertSupabaseConfigured();
  const { error } = await supabase.rpc('delete_expense_with_log', {
    p_expense_id: expenseId,
  });

  if (error) {
    throw new Error(toUserFriendlyError(error, 'Failed to delete expense.'));
  }
}

export async function uploadReceiptFile({ groupId, userId, file }) {
  const supabase = assertSupabaseConfigured();
  if (!file) return null;

  const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
  if (!allowed.includes(file.type)) {
    throw new Error('Receipts must be JPEG, PNG, WebP, or PDF.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Receipt file size must be 5 MB or less.');
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const path = `${groupId}/${userId}/${Date.now()}_${safeName}`;

  const { error } = await supabase.storage
    .from('expense-receipts')
    .upload(path, file, { upsert: false });

  if (error) {
    throw new Error(toUserFriendlyError(error, 'Failed to upload receipt file.'));
  }
  return path;
}

export async function getReceiptSignedUrl(path) {
  if (!path) return null;
  const supabase = assertSupabaseConfigured();
  const { data, error } = await supabase.storage
    .from('expense-receipts')
    .createSignedUrl(path, 3600);

  if (error) {
    throw new Error(toUserFriendlyError(error, 'Could not load receipt preview.'));
  }
  return data?.signedUrl || null;
}

export async function fetchExpenseComments(expenseId) {
  const supabase = assertSupabaseConfigured();
  const { data, error } = await supabase
    .from('expense_comments')
    .select(`
      id, expense_id, group_id, user_id, content, created_at,
      author:user_id (id, full_name, usn, avatar_color)
    `)
    .eq('expense_id', expenseId)
    .order('created_at', { ascending: true });

  if (error) {
    throw new Error(toUserFriendlyError(error, 'Failed to load comments.'));
  }
  return data || [];
}

export async function addExpenseComment({ expenseId, groupId, userId, content }) {
  const supabase = assertSupabaseConfigured();
  const clean = (content || '').trim();
  if (!clean) throw new Error('Comment cannot be empty.');

  const { data, error } = await supabase
    .from('expense_comments')
    .insert({
      expense_id: expenseId,
      group_id: groupId,
      user_id: userId,
      content: clean,
    })
    .select(`
      id, expense_id, group_id, user_id, content, created_at,
      author:user_id (id, full_name, usn, avatar_color)
    `)
    .single();

  if (error) {
    throw new Error(toUserFriendlyError(error, 'Failed to post comment.'));
  }
  return data;
}
