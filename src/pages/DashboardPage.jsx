import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  FolderKanban,
  KeyRound,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  Wallet,
} from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { EmptyState } from '../components/common/EmptyState';
import { LoadingSkeleton } from '../components/common/LoadingSkeleton';
import { GroupCard } from '../components/groups/GroupCard';
import { CreateGroupModal } from '../components/groups/CreateGroupModal';
import { JoinGroupModal } from '../components/groups/JoinGroupModal';
import { useAuth } from '../contexts/AuthContext';
import { fetchUserGroups } from '../services/groupService';
import { fetchDashboardOverview } from '../services/analyticsService';
import { formatCurrency } from '../utils/currency';
import { formatDate, formatRelativeTime } from '../utils/date';
import { toUserFriendlyError } from '../lib/errors';

export function DashboardPage() {
  const { profile, user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [groups, setGroups] = useState([]);
  const [overview, setOverview] = useState({
    recentExpenses: [],
    recentActivities: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [inviteFromUrl, setInviteFromUrl] = useState('');

  useEffect(() => {
    const code = searchParams.get('invite');
    if (code) {
      setInviteFromUrl(code.toUpperCase());
      setJoinOpen(true);
      searchParams.delete('invite');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const loadDashboard = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setError(null);
    try {
      const userGroups = await fetchUserGroups(user.id);
      setGroups(userGroups);
      const ov = await fetchDashboardOverview(user.id, userGroups);
      setOverview({
        recentExpenses: ov.recentExpenses,
        recentActivities: ov.recentActivities,
      });
    } catch (err) {
      setError(toUserFriendlyError(err, 'Unable to load your dashboard.'));
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const metrics = useMemo(() => {
    let totalGroupExpensesPaise = 0;
    let totalToPayPaise = 0;
    let totalToReceivePaise = 0;

    for (const g of groups) {
      totalGroupExpensesPaise += Number(g.totalSpendingPaise || 0);
      const net = Number(g.userNetBalancePaise || 0);
      if (net < 0) totalToPayPaise += Math.abs(net);
      if (net > 0) totalToReceivePaise += net;
    }

    return {
      totalGroups: groups.length,
      totalGroupExpensesPaise,
      totalToPayPaise,
      totalToReceivePaise,
    };
  }, [groups]);

  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return groups;
    return groups.filter(
      (g) =>
        g.name.toLowerCase().includes(q) ||
        (g.description || '').toLowerCase().includes(q)
    );
  }, [groups, searchQuery]);

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Welcome Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              Welcome back, {profile?.full_name}!
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Here&apos;s your live summary across all shared groups.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Button variant="secondary" icon={KeyRound} onClick={() => setJoinOpen(true)}>
              Join Group
            </Button>
            <Button icon={Plus} onClick={() => setCreateOpen(true)}>
              Create Group
            </Button>
          </div>
        </div>

        {/* Error Retry Banner */}
        {error && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            <span>{error}</span>
            <Button variant="secondary" size="sm" icon={RefreshCw} onClick={loadDashboard}>
              Retry
            </Button>
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Card>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Total Groups
              </span>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                <FolderKanban className="h-5 w-5" />
              </div>
            </div>
            <p className="mt-3 text-2xl font-extrabold text-slate-900 tabular-nums">
              {metrics.totalGroups}
            </p>
            <p className="mt-1 text-xs text-slate-500">Active memberships</p>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Total Group Expenses
              </span>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                <Wallet className="h-5 w-5" />
              </div>
            </div>
            <p className="mt-3 text-2xl font-extrabold text-slate-900 tabular-nums">
              {formatCurrency(metrics.totalGroupExpensesPaise, 'INR')}
            </p>
            <p className="mt-1 text-xs text-slate-500">Combined group spending</p>
          </Card>

          <Card className="border-rose-200/70">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-rose-700">
                You Need to Pay
              </span>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                <ArrowUpRight className="h-5 w-5" />
              </div>
            </div>
            <p className="mt-3 text-2xl font-extrabold text-rose-600 tabular-nums">
              {formatCurrency(metrics.totalToPayPaise, 'INR')}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {metrics.totalToPayPaise === 0 ? 'No pending dues' : 'Across groups you owe'}
            </p>
          </Card>

          <Card className="border-emerald-200/70">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                You Will Receive
              </span>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <ArrowDownLeft className="h-5 w-5" />
              </div>
            </div>
            <p className="mt-3 text-2xl font-extrabold text-emerald-600 tabular-nums">
              {formatCurrency(metrics.totalToReceivePaise, 'INR')}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {metrics.totalToReceivePaise === 0 ? 'Nothing owed to you' : 'Owed back to you'}
            </p>
          </Card>
        </div>

        {/* Groups Section */}
        <section className="space-y-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Your Groups</h2>
              <p className="text-xs text-slate-500">
                Synced directly from PostgreSQL across all your devices.
              </p>
            </div>

            {groups.length > 0 && (
              <div className="relative w-full sm:w-72">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search groups..."
                  className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm focus:border-brand-500 focus:outline-none"
                />
              </div>
            )}
          </div>

          {loading ? (
            <LoadingSkeleton rows={3} type="cards" />
          ) : filteredGroups.length === 0 ? (
            <EmptyState
              icon={FolderKanban}
              title={groups.length === 0 ? 'No groups yet' : 'No groups match your search'}
              description={
                groups.length === 0
                  ? 'Create a new expense group for roommates, trips, or events, or join one using an invite code.'
                  : 'Try searching with a different group name.'
              }
              action={
                groups.length === 0 ? (
                  <div className="flex flex-wrap justify-center gap-2.5">
                    <Button variant="secondary" icon={KeyRound} onClick={() => setJoinOpen(true)}>
                      Join with Code
                    </Button>
                    <Button icon={Plus} onClick={() => setCreateOpen(true)}>
                      Create Group
                    </Button>
                  </div>
                ) : null
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filteredGroups.map((group) => (
                <GroupCard key={group.id} group={group} />
              ))}
            </div>
          )}
        </section>

        {/* Recent Expenses & Recent Activity */}
        {!loading && groups.length > 0 && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Receipt className="h-5 w-5 text-brand-600" />
                  <h2 className="text-base font-bold text-slate-900">Recent Expenses</h2>
                </div>
              </div>
              {overview.recentExpenses.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-400">
                  No expenses logged across your groups yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {overview.recentExpenses.map((exp) => (
                    <Link
                      key={exp.id}
                      to={`/groups/${exp.group_id}?tab=expenses`}
                      className="flex items-center justify-between gap-3 py-3 transition hover:bg-slate-50/70 rounded-lg px-2 -mx-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">{exp.title}</p>
                        <p className="text-xs text-slate-500">
                          {exp.groups?.name} · Paid by {exp.payer?.full_name || 'Member'} ·{' '}
                          {formatDate(exp.expense_date)}
                        </p>
                      </div>
                      <span className="shrink-0 text-sm font-bold text-slate-900 tabular-nums">
                        {formatCurrency(exp.amount_paise, exp.groups?.currency || 'INR')}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </Card>

            <Card>
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Activity className="h-5 w-5 text-violet-600" />
                  <h2 className="text-base font-bold text-slate-900">Recent Activity</h2>
                </div>
              </div>
              {overview.recentActivities.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-400">
                  No recent activity yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {overview.recentActivities.map((act) => (
                    <Link
                      key={act.id}
                      to={`/groups/${act.group_id}`}
                      className="flex items-start justify-between gap-3 py-3 transition hover:bg-slate-50/70 rounded-lg px-2 -mx-2"
                    >
                      <div className="min-w-0">
                        <p className="text-sm text-slate-800">{act.summary}</p>
                        <p className="text-xs text-slate-500">
                          {act.groups?.name} · {act.actor?.full_name || 'Member'}
                        </p>
                      </div>
                      <span className="shrink-0 text-[11px] text-slate-400">
                        {formatRelativeTime(act.created_at)}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </Card>
          </div>
        )}
      </div>

      <CreateGroupModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={loadDashboard}
      />
      <JoinGroupModal
        isOpen={joinOpen}
        onClose={() => setJoinOpen(false)}
        onJoined={loadDashboard}
        initialCode={inviteFromUrl}
      />
    </AppLayout>
  );
}
