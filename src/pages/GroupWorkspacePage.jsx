import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  BarChart3,
  Crown,
  HandCoins,
  LayoutGrid,
  LogOut,
  Plus,
  Receipt,
  RefreshCw,
  Scale,
  Settings,
  ShieldAlert,
  Trash2,
  UserMinus,
  Users,
} from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { Avatar } from '../components/common/Avatar';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { LoadingSkeleton } from '../components/common/LoadingSkeleton';
import { InviteCodeCard } from '../components/groups/InviteCodeCard';
import { ExpenseFormModal } from '../components/expenses/ExpenseFormModal';
import { ExpenseDetailModal } from '../components/expenses/ExpenseDetailModal';
import { ExpenseList } from '../components/expenses/ExpenseList';
import { BalanceSummaryCards } from '../components/balances/BalanceSummaryCards';
import { MemberBalancesTable } from '../components/balances/MemberBalancesTable';
import { SettlementSuggestionsList } from '../components/balances/SettlementSuggestionsList';
import { RecordSettlementModal } from '../components/settlements/RecordSettlementModal';
import { SettlementHistoryList } from '../components/settlements/SettlementHistoryList';
import { CategorySpendingChart } from '../charts/CategorySpendingChart';
import { MonthlySpendingChart } from '../charts/MonthlySpendingChart';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useGroupWorkspace } from '../hooks/useGroupWorkspace';
import {
  deleteGroupPermanently,
  leaveGroup,
  regenerateInviteCode,
  removeGroupMember,
  transferGroupOwnership,
  updateGroupDetails,
} from '../services/groupService';
import { formatCurrency, paiseToRupees, rupeesToPaise } from '../utils/currency';
import { formatDate, formatRelativeTime } from '../utils/date';

export function GroupWorkspacePage() {
  const { groupId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();

  const {
    workspace,
    loading,
    error,
    reload,
    memberMap,
    activeMembers,
    allMembers,
    balances,
    myBalance,
    isOwner,
    categoryChartData,
    monthlyChartData,
  } = useGroupWorkspace(groupId, user?.id);

  const initialTab = searchParams.get('tab') || 'overview';
  const [activeTab, setActiveTab] = useState(initialTab);

  // Modals
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [viewingExpense, setViewingExpense] = useState(null);
  const [settlementModalOpen, setSettlementModalOpen] = useState(false);
  const [prefilledSuggestion, setPrefilledSuggestion] = useState(null);

  // Confirmation states
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [removeTarget, setRemoveTarget] = useState(null);
  const [removing, setRemoving] = useState(false);
  const [transferTargetId, setTransferTargetId] = useState('');
  const [transferConfirmOpen, setTransferConfirmOpen] = useState(false);
  const [transferring, setTransferring] = useState(false);
  const [deleteGroupConfirmOpen, setDeleteGroupConfirmOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletingGroup, setDeletingGroup] = useState(false);

  // Manage Group form
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editBudget, setEditBudget] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam) setActiveTab(tabParam);
  }, [searchParams]);

  useEffect(() => {
    if (workspace?.group) {
      setEditName(workspace.group.name || '');
      setEditDesc(workspace.group.description || '');
      setEditBudget(
        workspace.group.monthly_budget_paise
          ? String(paiseToRupees(workspace.group.monthly_budget_paise))
          : ''
      );
    }
  }, [workspace?.group]);

  const switchTab = (tab) => {
    setActiveTab(tab);
    setSearchParams({ tab }, { replace: true });
  };

  if (loading && !workspace) {
    return (
      <AppLayout>
        <div className="space-y-6">
          <LoadingSkeleton rows={3} type="cards" />
          <LoadingSkeleton rows={4} type="list" />
        </div>
      </AppLayout>
    );
  }

  if (error || !workspace) {
    return (
      <AppLayout>
        <Card className="mx-auto max-w-lg py-10 text-center">
          <h2 className="text-lg font-bold text-slate-900">Unable to load group</h2>
          <p className="mt-2 text-sm text-slate-600">
            {error || 'This group may have been deleted or you no longer have access.'}
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link to="/dashboard">
              <Button variant="secondary" icon={ArrowLeft}>
                Back to Dashboard
              </Button>
            </Link>
            <Button icon={RefreshCw} onClick={reload}>
              Retry
            </Button>
          </div>
        </Card>
      </AppLayout>
    );
  }

  const { group, activeInvitation, expenses, settlements, activityLogs } = workspace;

  const tabs = [
    { id: 'overview', label: 'Overview', icon: LayoutGrid },
    { id: 'expenses', label: `Expenses (${expenses.length})`, icon: Receipt },
    { id: 'balances', label: 'Balances', icon: Scale },
    { id: 'settlements', label: 'Settlements', icon: HandCoins },
    { id: 'members', label: `Members (${activeMembers.length})`, icon: Users },
    ...(isOwner ? [{ id: 'manage', label: 'Manage Group', icon: Settings }] : []),
  ];

  // Current month spending for budget alert progress
  const currentMonthKey = new Date().toISOString().slice(0, 7);
  const currentMonthSpendPaise = expenses
    .filter((e) => String(e.expense_date).startsWith(currentMonthKey))
    .reduce((sum, e) => sum + Number(e.amount_paise || 0), 0);

  const handleRegenerateInvite = async () => {
    try {
      await regenerateInviteCode(group.id);
      toast.success('New invitation code generated.');
      await reload();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleLeaveGroup = async () => {
    setLeaving(true);
    try {
      await leaveGroup(group.id);
      toast.info(`You left "${group.name}". Your historical records remain preserved.`);
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.message);
      setLeaveConfirmOpen(false);
    } finally {
      setLeaving(false);
    }
  };

  const handleRemoveMember = async () => {
    if (!removeTarget) return;
    setRemoving(true);
    try {
      await removeGroupMember({ groupId: group.id, targetUserId: removeTarget.userId });
      toast.success(`${removeTarget.fullName} was removed. Past expenses remain preserved.`);
      setRemoveTarget(null);
      await reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setRemoving(false);
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const budgetPaise = editBudget.trim() ? rupeesToPaise(editBudget) : null;
      await updateGroupDetails({
        groupId: group.id,
        name: editName,
        description: editDesc,
        monthlyBudgetPaise: budgetPaise,
      });
      toast.success('Group settings updated.');
      await reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingSettings(false);
    }
  };

  const handleTransferOwnership = async () => {
    if (!transferTargetId) return;
    setTransferring(true);
    try {
      await transferGroupOwnership({ groupId: group.id, newOwnerId: transferTargetId });
      toast.success('Group ownership transferred successfully.');
      setTransferConfirmOpen(false);
      setTransferTargetId('');
      switchTab('overview');
      await reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setTransferring(false);
    }
  };

  const handleDeleteGroup = async () => {
    setDeletingGroup(true);
    try {
      await deleteGroupPermanently(group.id);
      toast.success(`Group "${group.name}" permanently deleted.`);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeletingGroup(false);
    }
  };

  const formatBalanceText = (bal) => {
    if (!bal || bal.netBalancePaise === 0) return 'You are all settled';
    if (bal.netBalancePaise > 0) {
      return `You will receive ${formatCurrency(bal.netBalancePaise, group.currency)}`;
    }
    return `You need to pay ${formatCurrency(Math.abs(bal.netBalancePaise), group.currency)}`;
  };

  const otherActiveMembers = activeMembers.filter((m) => m.userId !== user?.id);

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Group Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <Link
              to="/dashboard"
              className="no-print mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-brand-600"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> All Groups
            </Link>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                {group.name}
              </h1>
              <Badge tone="brand">{group.currency}</Badge>
              {isOwner && (
                <Badge tone="warning">
                  <Crown className="h-3 w-3" /> Owner
                </Badge>
              )}
            </div>
            {group.description && (
              <p className="mt-1 text-sm text-slate-500">{group.description}</p>
            )}
          </div>

          <div className="no-print flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              icon={HandCoins}
              onClick={() => {
                setPrefilledSuggestion(null);
                setSettlementModalOpen(true);
              }}
            >
              Settle Up
            </Button>
            <Button
              size="sm"
              icon={Plus}
              onClick={() => {
                setEditingExpense(null);
                setExpenseModalOpen(true);
              }}
            >
              Add Expense
            </Button>
            {!isOwner && (
              <Button
                variant="ghost"
                size="sm"
                icon={LogOut}
                className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                onClick={() => setLeaveConfirmOpen(true)}
              >
                Leave
              </Button>
            )}
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="no-print -mx-4 overflow-x-auto border-b border-slate-200 px-4 sm:mx-0 sm:px-0">
          <nav className="flex min-w-max gap-1">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => switchTab(tab.id)}
                  className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition ${
                    active
                      ? 'border-brand-600 text-brand-700'
                      : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* TAB 1: OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Total Group Spending
                </p>
                <p className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
                  {formatCurrency(balances.totalGroupSpendingPaise, group.currency)}
                </p>
                <p className="mt-1 text-xs text-slate-500">{expenses.length} total expenses</p>
              </Card>

              <Card>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Active Members
                </p>
                <p className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
                  {activeMembers.length}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Created {formatDate(group.created_at)}
                </p>
              </Card>

              <Card className="sm:col-span-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Your Balance Summary
                </p>
                <p
                  className={`mt-2 text-2xl font-extrabold ${
                    (myBalance?.netBalancePaise || 0) > 0
                      ? 'text-emerald-600'
                      : (myBalance?.netBalancePaise || 0) < 0
                        ? 'text-rose-600'
                        : 'text-slate-800'
                  }`}
                >
                  {formatBalanceText(myBalance)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {balances.suggestedSettlements.length} suggested{' '}
                  {balances.suggestedSettlements.length === 1 ? 'payment' : 'payments'} pending
                </p>
              </Card>
            </div>

            {group.monthly_budget_paise && (
              <Card>
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="font-bold text-slate-900">This Month&apos;s Budget Limit</span>
                  <span className="font-semibold text-slate-700 tabular-nums">
                    {formatCurrency(currentMonthSpendPaise, group.currency)} /{' '}
                    {formatCurrency(group.monthly_budget_paise, group.currency)}
                  </span>
                </div>
                <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full transition-all ${
                      currentMonthSpendPaise > group.monthly_budget_paise
                        ? 'bg-rose-500'
                        : currentMonthSpendPaise > group.monthly_budget_paise * 0.8
                          ? 'bg-amber-500'
                          : 'bg-brand-600'
                    }`}
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round((currentMonthSpendPaise / group.monthly_budget_paise) * 100)
                      )}%`,
                    }}
                  />
                </div>
              </Card>
            )}

            <InviteCodeCard
              code={activeInvitation?.code}
              groupName={group.name}
              isOwner={isOwner}
              onRegenerate={handleRegenerateInvite}
            />

            {/* Charts */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <Card>
                <div className="mb-4 flex items-center gap-2">
                  <BarChart3 className="h-5 w-5 text-brand-600" />
                  <h3 className="text-base font-bold text-slate-900">Spending by Category</h3>
                </div>
                <CategorySpendingChart data={categoryChartData} currency={group.currency} />
              </Card>

              <Card>
                <div className="mb-4 flex items-center gap-2">
                  <BarChart3 className="h-5 w-5 text-violet-600" />
                  <h3 className="text-base font-bold text-slate-900">Monthly Spending Trend</h3>
                </div>
                <MonthlySpendingChart data={monthlyChartData} currency={group.currency} />
              </Card>
            </div>

            <SettlementSuggestionsList
              suggestions={balances.suggestedSettlements}
              currency={group.currency}
              onSettleSuggestion={(s) => {
                setPrefilledSuggestion(s);
                setSettlementModalOpen(true);
              }}
            />

            {/* Recent Expenses & Recent Activity */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <Card>
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-base font-bold text-slate-900">Recent Expenses</h3>
                  <button
                    type="button"
                    onClick={() => switchTab('expenses')}
                    className="text-xs font-semibold text-brand-600 hover:underline"
                  >
                    View all
                  </button>
                </div>
                {expenses.length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-400">No expenses yet.</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {expenses.slice(0, 5).map((exp) => {
                      const payer = memberMap.get(exp.paid_by);
                      return (
                        <button
                          key={exp.id}
                          type="button"
                          onClick={() => setViewingExpense(exp)}
                          className="flex w-full items-center justify-between py-2.5 text-left hover:bg-slate-50 rounded-lg px-2 -mx-2"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-900">
                              {exp.title}
                            </p>
                            <p className="text-xs text-slate-500">
                              {payer?.fullName || 'Member'} · {formatDate(exp.expense_date)}
                            </p>
                          </div>
                          <span className="shrink-0 text-sm font-bold text-slate-900 tabular-nums">
                            {formatCurrency(exp.amount_paise, group.currency)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </Card>

              <Card>
                <div className="mb-3 flex items-center gap-2">
                  <Activity className="h-4 w-4 text-brand-600" />
                  <h3 className="text-base font-bold text-slate-900">Recent Activity</h3>
                </div>
                {activityLogs.length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-400">No activity recorded.</p>
                ) : (
                  <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
                    {activityLogs.slice(0, 10).map((log) => (
                      <div key={log.id} className="flex items-start justify-between gap-3 text-xs">
                        <p className="text-slate-700">
                          <span className="font-semibold text-slate-900">
                            {log.actor?.full_name || 'Member'}:
                          </span>{' '}
                          {log.summary}
                        </p>
                        <span className="shrink-0 text-slate-400">
                          {formatRelativeTime(log.created_at)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          </div>
        )}

        {/* TAB 2: EXPENSES */}
        {activeTab === 'expenses' && (
          <ExpenseList
            group={group}
            expenses={expenses}
            members={allMembers}
            memberMap={memberMap}
            currentUserId={user?.id}
            onAddExpense={() => {
              setEditingExpense(null);
              setExpenseModalOpen(true);
            }}
            onEditExpense={(exp) => {
              setEditingExpense(exp);
              setExpenseModalOpen(true);
            }}
            onViewExpense={(exp) => setViewingExpense(exp)}
            onRefresh={reload}
          />
        )}

        {/* TAB 3: BALANCES */}
        {activeTab === 'balances' && (
          <div className="space-y-6">
            <BalanceSummaryCards
              myBalance={myBalance}
              balances={balances}
              currency={group.currency}
            />
            <MemberBalancesTable
              memberBalances={balances.memberBalances}
              currentUserId={user?.id}
              currency={group.currency}
            />
            <SettlementSuggestionsList
              suggestions={balances.suggestedSettlements}
              currency={group.currency}
              onSettleSuggestion={(s) => {
                setPrefilledSuggestion(s);
                setSettlementModalOpen(true);
              }}
            />
          </div>
        )}

        {/* TAB 4: SETTLEMENTS */}
        {activeTab === 'settlements' && (
          <div className="space-y-6">
            <SettlementSuggestionsList
              suggestions={balances.suggestedSettlements}
              currency={group.currency}
              onSettleSuggestion={(s) => {
                setPrefilledSuggestion(s);
                setSettlementModalOpen(true);
              }}
            />
            <SettlementHistoryList
              group={group}
              settlements={settlements}
              memberMap={memberMap}
              onRecordPayment={() => {
                setPrefilledSuggestion(null);
                setSettlementModalOpen(true);
              }}
              onRefresh={reload}
            />
          </div>
        )}

        {/* TAB 5: MEMBERS */}
        {activeTab === 'members' && (
          <div className="space-y-4">
            <InviteCodeCard
              code={activeInvitation?.code}
              groupName={group.name}
              isOwner={isOwner}
              onRegenerate={handleRegenerateInvite}
            />

            <Card padding="p-0" className="overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Group Members</h3>
                  <p className="text-xs text-slate-500">
                    Active participants and historical contributors.
                  </p>
                </div>
                {!isOwner && (
                  <Button
                    variant="danger"
                    size="sm"
                    icon={LogOut}
                    onClick={() => setLeaveConfirmOpen(true)}
                  >
                    Leave Group
                  </Button>
                )}
              </div>

              <div className="divide-y divide-slate-100">
                {allMembers.map((m) => {
                  const isMe = m.userId === user?.id;
                  return (
                    <div
                      key={m.userId}
                      className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                    >
                      <div className="flex items-center gap-3">
                        <Avatar name={m.fullName} color={m.avatarColor} size="md" />
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-bold text-slate-900">
                              {m.fullName} {isMe && <span className="text-brand-600">(You)</span>}
                            </p>
                            {m.userId === group.owner_id && (
                              <Badge tone="warning">
                                <Crown className="h-3 w-3" /> Owner
                              </Badge>
                            )}
                            {m.status !== 'active' && (
                              <Badge tone="neutral">
                                {m.status === 'left' ? 'Left Group' : 'Removed'}
                              </Badge>
                            )}
                          </div>
                          <p className="font-mono text-xs text-slate-500">{m.usn}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="text-right text-xs tabular-nums">
                          {m.netBalancePaise === 0 ? (
                            <span className="font-medium text-slate-500">Settled</span>
                          ) : m.netBalancePaise > 0 ? (
                            <span className="font-bold text-emerald-600">
                              Gets {formatCurrency(m.netBalancePaise, group.currency)}
                            </span>
                          ) : (
                            <span className="font-bold text-rose-600">
                              Owes {formatCurrency(Math.abs(m.netBalancePaise), group.currency)}
                            </span>
                          )}
                        </div>

                        {isOwner && m.status === 'active' && m.userId !== user?.id && (
                          <Button
                            variant="secondary"
                            size="sm"
                            icon={UserMinus}
                            onClick={() => setRemoveTarget(m)}
                          >
                            Remove
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>

            {isOwner && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
                As the group owner, you must transfer ownership in the{' '}
                <button
                  type="button"
                  onClick={() => switchTab('manage')}
                  className="font-bold underline"
                >
                  Manage Group
                </button>{' '}
                tab before leaving this group.
              </div>
            )}
          </div>
        )}

        {/* TAB 6: MANAGE GROUP (OWNER ONLY) */}
        {activeTab === 'manage' && isOwner && (
          <div className="space-y-6">
            <Card>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Group Settings</h3>
                  <p className="text-xs text-slate-500">
                    Created on {formatDate(group.created_at)} · Owner-only controls
                  </p>
                </div>
              </div>

              <form onSubmit={handleSaveSettings} className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      Group Name
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      Monthly Budget Limit ({group.currency})
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      value={editBudget}
                      onChange={(e) => setEditBudget(e.target.value)}
                      placeholder="Optional"
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Description
                  </label>
                  <textarea
                    rows={2}
                    maxLength={250}
                    value={editDesc}
                    onChange={(e) => setEditDesc(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-brand-500 focus:outline-none"
                  />
                </div>

                <Button type="submit" loading={savingSettings}>
                  Save Group Details
                </Button>
              </form>
            </Card>

            <InviteCodeCard
              code={activeInvitation?.code}
              groupName={group.name}
              isOwner={isOwner}
              onRegenerate={handleRegenerateInvite}
            />

            {/* Transfer Ownership */}
            <Card>
              <h3 className="text-base font-bold text-slate-900">Transfer Group Ownership</h3>
              <p className="mt-1 text-xs text-slate-500">
                Assign another active member as the new owner. Required before you can leave the group.
              </p>

              {otherActiveMembers.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500">
                  No other active members available to receive ownership.
                </p>
              ) : (
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <select
                    value={transferTargetId}
                    onChange={(e) => setTransferTargetId(e.target.value)}
                    className="min-w-[240px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
                  >
                    <option value="">Select new owner...</option>
                    {otherActiveMembers.map((m) => (
                      <option key={m.userId} value={m.userId}>
                        {m.fullName} ({m.usn})
                      </option>
                    ))}
                  </select>
                  <Button
                    variant="secondary"
                    disabled={!transferTargetId}
                    onClick={() => setTransferConfirmOpen(true)}
                  >
                    Transfer Ownership
                  </Button>
                </div>
              )}
            </Card>

            {/* Danger Zone */}
            <Card className="border-rose-200 bg-rose-50/30">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
                    <ShieldAlert className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-rose-900">Delete Group Permanently</h3>
                    <p className="mt-0.5 text-xs text-rose-700">
                      Permanently deletes group membership, expenses, splits, settlements, and activity logs. This cannot be undone.
                    </p>
                  </div>
                </div>
                <Button
                  variant="danger"
                  icon={Trash2}
                  onClick={() => {
                    setDeleteConfirmText('');
                    setDeleteGroupConfirmOpen(true);
                  }}
                >
                  Delete Group
                </Button>
              </div>
            </Card>
          </div>
        )}
      </div>

      {/* Expense Add/Edit Modal */}
      <ExpenseFormModal
        isOpen={expenseModalOpen}
        onClose={() => {
          setExpenseModalOpen(false);
          setEditingExpense(null);
        }}
        group={group}
        members={allMembers}
        expense={editingExpense}
        onSaved={reload}
      />

      {/* Expense Detail Modal */}
      <ExpenseDetailModal
        isOpen={Boolean(viewingExpense)}
        onClose={() => setViewingExpense(null)}
        expense={viewingExpense}
        currency={group.currency}
        memberMap={memberMap}
      />

      {/* Record Settlement Modal */}
      <RecordSettlementModal
        isOpen={settlementModalOpen}
        onClose={() => {
          setSettlementModalOpen(false);
          setPrefilledSuggestion(null);
        }}
        group={group}
        members={allMembers}
        suggestedSettlement={prefilledSuggestion}
        suggestedList={balances.suggestedSettlements}
        onSaved={reload}
      />

      {/* Remove Member Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        onConfirm={handleRemoveMember}
        loading={removing}
        title={`Remove ${removeTarget?.fullName}?`}
        message="Removing a member prevents them from adding or viewing future group expenses."
        details={[
          'All historical expense records and splits involving this member will be preserved.',
          removeTarget?.netBalancePaise === 0
            ? 'Their current outstanding balance is settled (₹0).'
            : removeTarget?.netBalancePaise > 0
              ? `Outstanding balance: Group owes ${removeTarget?.fullName} ${formatCurrency(
                  removeTarget?.netBalancePaise,
                  group.currency
                )}.`
              : `Outstanding balance: ${removeTarget?.fullName} owes the group ${formatCurrency(
                  Math.abs(removeTarget?.netBalancePaise || 0),
                  group.currency
                )}.`,
        ]}
        confirmLabel="Remove Member"
      />

      {/* Leave Group Confirmation */}
      <ConfirmDialog
        isOpen={leaveConfirmOpen}
        onClose={() => setLeaveConfirmOpen(false)}
        onConfirm={handleLeaveGroup}
        loading={leaving}
        variant="warning"
        title={`Leave "${group.name}"?`}
        message="You will lose access to this group workspace until you rejoin with a valid invitation code."
        details={[
          myBalance?.netBalancePaise === 0
            ? 'Your current balance in this group is settled.'
            : myBalance?.netBalancePaise > 0
              ? `Note: You are currently owed ${formatCurrency(
                  myBalance.netBalancePaise,
                  group.currency
                )} in this group.`
              : `Note: You currently owe ${formatCurrency(
                  Math.abs(myBalance?.netBalancePaise || 0),
                  group.currency
                )} in this group.`,
          'Your past expenses and splits will NOT be deleted or altered.',
          'You can rejoin later if you have an active invitation code.',
        ]}
        confirmLabel="Leave Group"
      />

      {/* Transfer Ownership Confirmation */}
      <ConfirmDialog
        isOpen={transferConfirmOpen}
        onClose={() => setTransferConfirmOpen(false)}
        onConfirm={handleTransferOwnership}
        loading={transferring}
        variant="warning"
        title="Transfer Group Ownership?"
        message={`Are you sure you want to make ${
          memberMap.get(transferTargetId)?.fullName || 'this member'
        } the new owner of "${group.name}"?`}
        details={[
          'You will become a regular member and lose owner-only controls.',
          'The new owner can edit settings, remove members, and delete the group.',
        ]}
        confirmLabel="Confirm Transfer"
      />

      {/* Permanent Delete Group Confirmation */}
      <ConfirmDialog
        isOpen={deleteGroupConfirmOpen}
        onClose={() => setDeleteGroupConfirmOpen(false)}
        onConfirm={handleDeleteGroup}
        loading={deletingGroup}
        title={`Permanently Delete "${group.name}"?`}
        message="This action is irreversible and permanently erases all group data:"
        details={[
          'All group memberships and invitations',
          'All expenses and participant splits',
          'All settlement payment records',
          'All group activity logs and comments',
        ]}
        confirmInputExpected={group.name}
        confirmInputValue={deleteConfirmText}
        onConfirmInputChange={setDeleteConfirmText}
        confirmLabel="Delete Permanently"
      />
    </AppLayout>
  );
}
