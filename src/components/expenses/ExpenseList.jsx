import { useMemo, useState } from 'react';
import {
  Download,
  Edit3,
  Eye,
  Plus,
  Printer,
  Receipt,
  Repeat,
  Search,
  Trash2,
} from 'lucide-react';
import { EXPENSE_CATEGORIES } from '../../lib/constants';
import { formatCurrency } from '../../utils/currency';
import { formatDate } from '../../utils/date';
import { exportExpensesToCsv } from '../../utils/csvExport';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { EmptyState } from '../common/EmptyState';
import { Pagination } from '../common/Pagination';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { deleteExpense } from '../../services/expenseService';
import { useToast } from '../../contexts/ToastContext';

const PAGE_SIZE = 10;

export function ExpenseList({
  group,
  expenses = [],
  members = [],
  memberMap,
  currentUserId,
  onAddExpense,
  onEditExpense,
  onViewExpense,
  onRefresh,
}) {
  const toast = useToast();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [payerFilter, setPayerFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState('date_desc');
  const [page, setPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses
      .filter((exp) => {
        if (categoryFilter !== 'ALL' && exp.category !== categoryFilter) return false;
        if (payerFilter !== 'ALL' && exp.paid_by !== payerFilter) return false;
        if (dateFrom && exp.expense_date < dateFrom) return false;
        if (dateTo && exp.expense_date > dateTo) return false;
        if (q) {
          const hay = `${exp.title} ${exp.description || ''} ${exp.notes || ''} ${exp.category}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'date_asc') return a.expense_date.localeCompare(b.expense_date);
        if (sortBy === 'amount_desc') return Number(b.amount_paise) - Number(a.amount_paise);
        if (sortBy === 'amount_asc') return Number(a.amount_paise) - Number(b.amount_paise);
        return b.expense_date.localeCompare(a.expense_date) || b.created_at.localeCompare(a.created_at);
      });
  }, [expenses, search, categoryFilter, payerFilter, dateFrom, dateTo, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const filteredTotalPaise = filtered.reduce((sum, e) => sum + Number(e.amount_paise || 0), 0);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteExpense(deleteTarget.id);
      toast.success(`Deleted expense "${deleteTarget.title}".`);
      setDeleteTarget(null);
      onRefresh?.();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="no-print flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search expenses by title, notes, category..."
              className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm focus:border-brand-500 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              icon={Download}
              onClick={() => exportExpensesToCsv(group.name, filtered, memberMap, group.currency)}
              disabled={filtered.length === 0}
            >
              CSV
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={Printer}
              onClick={() => window.print()}
              disabled={filtered.length === 0}
            >
              Print
            </Button>
            <Button size="sm" icon={Plus} onClick={onAddExpense}>
              Add Expense
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="ALL">All Categories</option>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>

          <select
            value={payerFilter}
            onChange={(e) => {
              setPayerFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="ALL">Paid by Anyone</option>
            {members.map((m) => (
              <option key={m.userId} value={m.userId}>
                Paid by {m.fullName}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value);
              setPage(1);
            }}
            aria-label="Filter from date"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700"
          />

          <input
            type="date"
            value={dateTo}
            onChange={(e) => {
              setDateTo(e.target.value);
              setPage(1);
            }}
            aria-label="Filter to date"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700"
          />

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="date_desc">Newest First</option>
            <option value="date_asc">Oldest First</option>
            <option value="amount_desc">Highest Amount</option>
            <option value="amount_asc">Lowest Amount</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-xs text-slate-500">
          <span>
            {filtered.length} matching {filtered.length === 1 ? 'expense' : 'expenses'}
          </span>
          <span className="font-semibold text-slate-800 tabular-nums">
            Filtered Total: {formatCurrency(filteredTotalPaise, group.currency)}
          </span>
        </div>
      </div>

      {/* Expense List */}
      {paginated.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title={expenses.length === 0 ? 'No expenses recorded yet' : 'No matching expenses'}
          description={
            expenses.length === 0
              ? 'Add your first shared expense to split costs accurately with group members.'
              : 'Try clearing or adjusting your search and filter criteria.'
          }
          action={
            expenses.length === 0 ? (
              <Button icon={Plus} onClick={onAddExpense}>
                Add First Expense
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
          <div className="divide-y divide-slate-100">
            {paginated.map((exp) => {
              const payer = memberMap.get(exp.paid_by);
              const mySplit = (exp.expense_splits || []).find((s) => s.user_id === currentUserId);
              const catMeta = EXPENSE_CATEGORIES.find((c) => c.value === exp.category);

              return (
                <div
                  key={exp.id}
                  className="flex flex-col gap-3 p-4 transition hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onViewExpense(exp)}
                        className="truncate text-left text-sm font-bold text-slate-900 hover:text-brand-600"
                      >
                        {exp.title}
                      </button>
                      <span
                        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                          catMeta?.bg || 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {exp.category}
                      </span>
                      {exp.is_recurring && (
                        <Badge tone="warning">
                          <Repeat className="h-3 w-3" /> {exp.recurrence_interval}
                        </Badge>
                      )}
                    </div>

                    <p className="text-xs text-slate-500">
                      Paid by <span className="font-semibold text-slate-700">{payer?.fullName || 'Member'}</span> ·{' '}
                      {formatDate(exp.expense_date)} ·{' '}
                      {(exp.expense_splits || []).length} participants ({exp.split_method} split)
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <div className="text-left sm:text-right tabular-nums">
                      <p className="text-base font-extrabold text-slate-900">
                        {formatCurrency(exp.amount_paise, group.currency)}
                      </p>
                      <p className="text-[11px] font-medium text-slate-500">
                        {mySplit
                          ? `Your share: ${formatCurrency(mySplit.share_paise, group.currency)}`
                          : 'Not included in split'}
                      </p>
                    </div>

                    <div className="no-print flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onViewExpense(exp)}
                        className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        title="View details"
                        aria-label="View expense details"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditExpense(exp)}
                        className="rounded-lg p-2 text-slate-400 hover:bg-brand-50 hover:text-brand-600"
                        title="Edit expense"
                        aria-label="Edit expense"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(exp)}
                        className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Delete expense"
                        aria-label="Delete expense"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="px-4 pb-4">
            <Pagination
              page={safePage}
              totalPages={totalPages}
              totalItems={filtered.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
            />
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title="Delete Expense?"
        message={`Are you sure you want to delete "${deleteTarget?.title}"?`}
        details={[
          'All participant splits for this expense will be removed.',
          'Group balances will recalculate immediately.',
        ]}
        confirmLabel="Delete Expense"
      />
    </div>
  );
}
