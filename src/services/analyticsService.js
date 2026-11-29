import { assertSupabaseConfigured } from '../lib/supabase';
import { toUserFriendlyError } from '../lib/errors';
import { EXPENSE_CATEGORIES } from '../lib/constants';

export async function fetchDashboardOverview(userId, groups = []) {
  const supabase = assertSupabaseConfigured();
  const groupIds = groups.map((g) => g.id);

  const [notificationsRes, expensesRes, activitiesRes] = await Promise.all([
    supabase
      .from('notifications')
      .select('id, group_id, title, message, type, is_read, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(25),
    groupIds.length > 0
      ? supabase
          .from('expenses')
          .select(`
            id, group_id, title, amount_paise, expense_date, category, paid_by, created_at,
            payer:paid_by (id, full_name, usn),
            groups:group_id (id, name, currency)
          `)
          .in('group_id', groupIds)
          .order('expense_date', { ascending: false })
          .order('created_at', { ascending: false })
          .limit(8)
      : Promise.resolve({ data: [], error: null }),
    groupIds.length > 0
      ? supabase
          .from('activity_logs')
          .select(`
            id, group_id, action_type, summary, created_at,
            actor:actor_id (id, full_name, usn),
            groups:group_id (id, name)
          `)
          .in('group_id', groupIds)
          .order('created_at', { ascending: false })
          .limit(10)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (notificationsRes.error || expensesRes.error || activitiesRes.error) {
    throw new Error(
      toUserFriendlyError(
        notificationsRes.error || expensesRes.error || activitiesRes.error,
        'Failed to load dashboard overview.'
      )
    );
  }

  return {
    notifications: notificationsRes.data || [],
    recentExpenses: expensesRes.data || [],
    recentActivities: activitiesRes.data || [],
  };
}

export async function fetchNotifications(userId) {
  const supabase = assertSupabaseConfigured();
  const { data, error } = await supabase
    .from('notifications')
    .select('id, group_id, title, message, type, is_read, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(30);

  if (error) {
    throw new Error(toUserFriendlyError(error, 'Failed to load notifications.'));
  }
  return data || [];
}

export async function markNotificationRead(notificationId) {
  const supabase = assertSupabaseConfigured();
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('id', notificationId);

  if (error) {
    throw new Error(toUserFriendlyError(error, 'Failed to mark notification read.'));
  }
}

export async function markAllNotificationsRead(userId) {
  const supabase = assertSupabaseConfigured();
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('user_id', userId)
    .eq('is_read', false);

  if (error) {
    throw new Error(toUserFriendlyError(error, 'Failed to mark notifications read.'));
  }
}

/**
 * Aggregates group expenses by category for Recharts visualization.
 */
export function buildCategoryChartData(expenses = []) {
  const totalsByCat = new Map();
  for (const exp of expenses) {
    const cat = exp.category || 'Others';
    totalsByCat.set(cat, (totalsByCat.get(cat) || 0) + Number(exp.amount_paise || 0));
  }

  return Array.from(totalsByCat.entries())
    .map(([category, paise]) => {
      const meta = EXPENSE_CATEGORIES.find((c) => c.value === category);
      return {
        category,
        amountPaise: paise,
        amountRupees: Number((paise / 100).toFixed(2)),
        color: meta?.color || '#64748b',
      };
    })
    .sort((a, b) => b.amountPaise - a.amountPaise);
}

/**
 * Aggregates group expenses by month (YYYY-MM) for Recharts bar/area visualization.
 */
export function buildMonthlyChartData(expenses = []) {
  const totalsByMonth = new Map();
  for (const exp of expenses) {
    if (!exp.expense_date) continue;
    const monthKey = String(exp.expense_date).slice(0, 7); // YYYY-MM
    totalsByMonth.set(monthKey, (totalsByMonth.get(monthKey) || 0) + Number(exp.amount_paise || 0));
  }

  return Array.from(totalsByMonth.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-12)
    .map(([monthKey, paise]) => {
      const [year, month] = monthKey.split('-');
      const d = new Date(Number(year), Number(month) - 1, 1);
      const label = new Intl.DateTimeFormat('en-IN', {
        month: 'short',
        year: '2-digit',
      }).format(d);

      return {
        monthKey,
        label,
        amountPaise: paise,
        amountRupees: Number((paise / 100).toFixed(2)),
      };
    });
}
