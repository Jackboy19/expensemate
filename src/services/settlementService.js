import { assertSupabaseConfigured } from '../lib/supabase';
import { toUserFriendlyError } from '../lib/errors';

export async function recordSettlement({
  groupId,
  payerId,
  receiverId,
  amountPaise,
  settlementDate,
  note = '',
}) {
  const supabase = assertSupabaseConfigured();
  const { data, error } = await supabase.rpc('record_settlement', {
    p_group_id: groupId,
    p_payer_id: payerId,
    p_receiver_id: receiverId,
    p_amount_paise: amountPaise,
    p_settlement_date: settlementDate,
    p_note: note || '',
  });

  if (error) {
    throw new Error(toUserFriendlyError(error, 'Failed to record payment.'));
  }
  return data;
}

export async function reverseSettlement({ settlementId, reason }) {
  const supabase = assertSupabaseConfigured();
  const { error } = await supabase.rpc('reverse_settlement', {
    p_settlement_id: settlementId,
    p_reason: reason || 'Reversed by member',
  });

  if (error) {
    throw new Error(toUserFriendlyError(error, 'Failed to reverse settlement.'));
  }
}
