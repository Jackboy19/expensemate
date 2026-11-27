import { assertSupabaseConfigured } from '../lib/supabase';
import { toUserFriendlyError } from '../lib/errors';

export async function createGroup({ name, description, currency = 'INR', monthlyBudgetPaise = null }) {
  const supabase = assertSupabaseConfigured();
  const { data, error } = await supabase.rpc('create_group_with_owner', {
    p_name: name,
    p_description: description || '',
    p_currency: currency,
    p_monthly_budget_paise: monthlyBudgetPaise,
  });

  if (error) {
    throw new Error(toUserFriendlyError(error, 'Failed to create group.'));
  }
  return data;
}

export async function previewGroupByInvite(code) {
  const supabase = assertSupabaseConfigured();
  const cleanCode = (code || '').trim().toUpperCase();
  if (!cleanCode) throw new Error('Please enter an invitation code.');

  const { data, error } = await supabase.rpc('preview_group_by_invite', {
    p_code: cleanCode,
  });

  if (error) {
    throw new Error(toUserFriendlyError(error, 'Invalid or expired invitation code.'));
  }
  return data;
}

export async function joinGroupByInvite(code) {
  const supabase = assertSupabaseConfigured();
  const cleanCode = (code || '').trim().toUpperCase();
  if (!cleanCode) throw new Error('Please enter an invitation code.');

  const { data, error } = await supabase.rpc('join_group_by_invite', {
    p_code: cleanCode,
  });

  if (error) {
    throw new Error(toUserFriendlyError(error, 'Unable to join group with this code.'));
  }
  return data;
}

export async function fetchUserGroups(userId) {
  const supabase = assertSupabaseConfigured();

  const { data: memberships, error: memErr } = await supabase
    .from('group_members')
    .select('group_id, role, status, joined_at')
    .eq('user_id', userId)
    .eq('status', 'active');

  if (memErr) {
    throw new Error(toUserFriendlyError(memErr, 'Failed to load your groups.'));
  }

  if (!memberships || memberships.length === 0) {
    return [];
  }

  const groupIds = memberships.map((m) => m.group_id);

  const [
    { data: groups, error: grpErr },
    { data: allMembers, error: allMemErr },
    { data: allExpenses, error: expErr },
    { data: allSplits, error: splErr },
    { data: allSettlements, error: setErr },
    { data: recentLogs, error: logErr },
  ] = await Promise.all([
    supabase
      .from('groups')
      .select('id, name, description, currency, owner_id, monthly_budget_paise, created_at, updated_at')
      .in('id', groupIds)
      .order('updated_at', { ascending: false }),
    supabase
      .from('group_members')
      .select('group_id, user_id, role, status')
      .in('group_id', groupIds),
    supabase
      .from('expenses')
      .select('id, group_id, title, amount_paise, paid_by, expense_date, category, created_at')
      .in('group_id', groupIds),
    supabase
      .from('expense_splits')
      .select('group_id, user_id, share_paise')
      .in('group_id', groupIds),
    supabase
      .from('settlements')
      .select('group_id, payer_id, receiver_id, amount_paise, is_reversed')
      .in('group_id', groupIds)
      .eq('is_reversed', false),
    supabase
      .from('activity_logs')
      .select('group_id, summary, created_at')
      .in('group_id', groupIds)
      .order('created_at', { ascending: false }),
  ]);

  if (grpErr || allMemErr || expErr || splErr || setErr || logErr) {
    throw new Error(
      toUserFriendlyError(
        grpErr || allMemErr || expErr || splErr || setErr || logErr,
        'Failed to load group summaries.'
      )
    );
  }

  return (groups || []).map((group) => {
    const activeMemberCount = (allMembers || []).filter(
      (m) => m.group_id === group.id && m.status === 'active'
    ).length;

    const groupExpenses = (allExpenses || []).filter((e) => e.group_id === group.id);
    const totalSpendingPaise = groupExpenses.reduce((sum, e) => sum + Number(e.amount_paise || 0), 0);

    const paidPaise = groupExpenses
      .filter((e) => e.paid_by === userId)
      .reduce((sum, e) => sum + Number(e.amount_paise || 0), 0);

    const sharePaise = (allSplits || [])
      .filter((s) => s.group_id === group.id && s.user_id === userId)
      .reduce((sum, s) => sum + Number(s.share_paise || 0), 0);

    const groupSettlements = (allSettlements || []).filter((s) => s.group_id === group.id);
    const settlementsPaidPaise = groupSettlements
      .filter((s) => s.payer_id === userId)
      .reduce((sum, s) => sum + Number(s.amount_paise || 0), 0);
    const settlementsReceivedPaise = groupSettlements
      .filter((s) => s.receiver_id === userId)
      .reduce((sum, s) => sum + Number(s.amount_paise || 0), 0);

    const userNetBalancePaise = paidPaise - sharePaise + settlementsPaidPaise - settlementsReceivedPaise;
    const latestLog = (recentLogs || []).find((l) => l.group_id === group.id);
    const myMembership = memberships.find((m) => m.group_id === group.id);

    return {
      ...group,
      myRole: myMembership?.role || 'member',
      activeMemberCount,
      expenseCount: groupExpenses.length,
      totalSpendingPaise,
      userNetBalancePaise,
      lastActivitySummary: latestLog?.summary || 'Group created',
      lastActivityAt: latestLog?.created_at || group.updated_at,
    };
  });
}

export async function fetchGroupWorkspace(groupId) {
  const supabase = assertSupabaseConfigured();

  const [
    { data: group, error: grpErr },
    { data: members, error: memErr },
    { data: invitations, error: invErr },
    { data: expenses, error: expErr },
    { data: settlements, error: setErr },
    { data: activityLogs, error: actErr },
  ] = await Promise.all([
    supabase
      .from('groups')
      .select('id, name, description, currency, owner_id, monthly_budget_paise, created_at, updated_at')
      .eq('id', groupId)
      .maybeSingle(),
    supabase
      .from('group_members')
      .select(`
        id, group_id, user_id, role, status, joined_at, left_at,
        profiles:user_id (id, full_name, usn, avatar_color)
      `)
      .eq('group_id', groupId)
      .order('joined_at', { ascending: true }),
    supabase
      .from('group_invitations')
      .select('id, code, is_active, uses_count, created_at')
      .eq('group_id', groupId)
      .eq('is_active', true)
      .order('created_at', { ascending: false })
      .limit(1),
    supabase
      .from('expenses')
      .select(`
        id, group_id, title, description, notes, amount_paise, paid_by, created_by,
        expense_date, category, split_method, receipt_path, is_recurring, recurrence_interval,
        created_at, updated_at,
        expense_splits (id, user_id, share_paise, percentage)
      `)
      .eq('group_id', groupId)
      .order('expense_date', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase
      .from('settlements')
      .select(`
        id, group_id, payer_id, receiver_id, amount_paise, settlement_date, note,
        created_by, is_reversed, reversed_at, reversed_by, reversal_reason, created_at
      `)
      .eq('group_id', groupId)
      .order('settlement_date', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase
      .from('activity_logs')
      .select(`
        id, group_id, actor_id, action_type, summary, metadata, created_at,
        actor:actor_id (id, full_name, usn, avatar_color)
      `)
      .eq('group_id', groupId)
      .order('created_at', { ascending: false })
      .limit(50),
  ]);

  if (grpErr || memErr || invErr || expErr || setErr || actErr) {
    throw new Error(
      toUserFriendlyError(
        grpErr || memErr || invErr || expErr || setErr || actErr,
        'Failed to load group workspace.'
      )
    );
  }

  if (!group) {
    throw new Error('Group not found or you do not have access to it.');
  }

  return {
    group,
    members: members || [],
    activeInvitation: invitations?.[0] || null,
    expenses: expenses || [],
    settlements: settlements || [],
    activityLogs: activityLogs || [],
  };
}

export async function updateGroupDetails({ groupId, name, description, monthlyBudgetPaise }) {
  const supabase = assertSupabaseConfigured();
  const { error } = await supabase.rpc('update_group_details', {
    p_group_id: groupId,
    p_name: name,
    p_description: description || '',
    p_monthly_budget_paise: monthlyBudgetPaise,
  });

  if (error) {
    throw new Error(toUserFriendlyError(error, 'Failed to update group details.'));
  }
}

export async function regenerateInviteCode(groupId) {
  const supabase = assertSupabaseConfigured();
  const { data, error } = await supabase.rpc('regenerate_invite_code', {
    p_group_id: groupId,
  });

  if (error) {
    throw new Error(toUserFriendlyError(error, 'Failed to regenerate invitation code.'));
  }
  return data;
}

export async function removeGroupMember({ groupId, targetUserId }) {
  const supabase = assertSupabaseConfigured();
  const { error } = await supabase.rpc('remove_group_member', {
    p_group_id: groupId,
    p_target_user_id: targetUserId,
  });

  if (error) {
    throw new Error(toUserFriendlyError(error, 'Failed to remove member.'));
  }
}

export async function leaveGroup(groupId) {
  const supabase = assertSupabaseConfigured();
  const { error } = await supabase.rpc('leave_group', {
    p_group_id: groupId,
  });

  if (error) {
    throw new Error(toUserFriendlyError(error, 'Unable to leave group.'));
  }
}

export async function transferGroupOwnership({ groupId, newOwnerId }) {
  const supabase = assertSupabaseConfigured();
  const { error } = await supabase.rpc('transfer_group_ownership', {
    p_group_id: groupId,
    p_new_owner_id: newOwnerId,
  });

  if (error) {
    throw new Error(toUserFriendlyError(error, 'Failed to transfer ownership.'));
  }
}

export async function deleteGroupPermanently(groupId) {
  const supabase = assertSupabaseConfigured();
  const { error } = await supabase.from('groups').delete().eq('id', groupId);

  if (error) {
    throw new Error(toUserFriendlyError(error, 'Failed to delete group.'));
  }
}
