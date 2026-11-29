import { useEffect, useMemo, useState } from 'react';
import { Upload, Repeat } from 'lucide-react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Avatar } from '../common/Avatar';
import { EXPENSE_CATEGORIES, SPLIT_METHODS } from '../../lib/constants';
import { formatCurrency, paiseToRupees, rupeesToPaise } from '../../utils/currency';
import {
  calculateEqualSplits,
  calculatePercentageSplits,
  calculateUnequalSplits,
} from '../../utils/splitCalculator';
import { todayIsoDate } from '../../utils/date';
import { createExpense, updateExpense, uploadReceiptFile } from '../../services/expenseService';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';

export function ExpenseFormModal({
  isOpen,
  onClose,
  group,
  members = [],
  expense = null,
  onSaved,
}) {
  const { user } = useAuth();
  const toast = useToast();
  const isEditing = Boolean(expense);

  const activeMembers = useMemo(
    () => members.filter((m) => m.status === 'active'),
    [members]
  );

  // Include inactive members only if editing an old expense they participated in
  const selectableMembers = useMemo(() => {
    if (!isEditing) return activeMembers;
    const involvedIds = new Set([
      expense.paid_by,
      ...(expense.expense_splits || []).map((s) => s.user_id),
    ]);
    return members.filter((m) => m.status === 'active' || involvedIds.has(m.userId));
  }, [isEditing, activeMembers, members, expense]);

  const [title, setTitle] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [paidBy, setPaidBy] = useState('');
  const [expenseDate, setExpenseDate] = useState(todayIsoDate());
  const [category, setCategory] = useState('Food');
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [splitMethod, setSplitMethod] = useState('equal');
  const [selectedIds, setSelectedIds] = useState([]);
  const [unequalAmounts, setUnequalAmounts] = useState({});
  const [percentages, setPercentages] = useState({});
  const [receiptFile, setReceiptFile] = useState(null);
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurrenceInterval, setRecurrenceInterval] = useState('monthly');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setReceiptFile(null);

    if (expense) {
      setTitle(expense.title || '');
      setAmountInput(paiseToRupees(expense.amount_paise).toFixed(2));
      setPaidBy(expense.paid_by || user?.id || '');
      setExpenseDate(expense.expense_date || todayIsoDate());
      setCategory(expense.category || 'Others');
      setDescription(expense.description || '');
      setNotes(expense.notes || '');
      setSplitMethod(expense.split_method || 'equal');
      setIsRecurring(Boolean(expense.is_recurring));
      setRecurrenceInterval(expense.recurrence_interval || 'monthly');

      const splits = expense.expense_splits || [];
      setSelectedIds(splits.map((s) => s.user_id));

      const amtMap = {};
      const pctMap = {};
      for (const s of splits) {
        amtMap[s.user_id] = paiseToRupees(s.share_paise).toFixed(2);
        if (s.percentage !== null && s.percentage !== undefined) {
          pctMap[s.user_id] = String(Number(s.percentage));
        }
      }
      setUnequalAmounts(amtMap);
      setPercentages(pctMap);
    } else {
      setTitle('');
      setAmountInput('');
      setPaidBy(user?.id || activeMembers[0]?.userId || '');
      setExpenseDate(todayIsoDate());
      setCategory('Food');
      setDescription('');
      setNotes('');
      setSplitMethod('equal');
      setSelectedIds(activeMembers.map((m) => m.userId));
      setUnequalAmounts({});
      setPercentages({});
      setIsRecurring(false);
      setRecurrenceInterval('monthly');
    }
  }, [isOpen, expense, user?.id, activeMembers]);

  const totalAmountPaise = rupeesToPaise(amountInput);

  const splitPreview = useMemo(() => {
    if (totalAmountPaise <= 0 || selectedIds.length === 0) {
      return { valid: false, error: null, splits: [] };
    }
    if (splitMethod === 'equal') {
      return calculateEqualSplits(totalAmountPaise, selectedIds);
    }
    if (splitMethod === 'unequal') {
      return calculateUnequalSplits(totalAmountPaise, selectedIds, unequalAmounts, group?.currency);
    }
    return calculatePercentageSplits(totalAmountPaise, selectedIds, percentages);
  }, [totalAmountPaise, selectedIds, splitMethod, unequalAmounts, percentages, group?.currency]);

  const previewMap = useMemo(() => {
    const map = new Map();
    for (const s of splitPreview.splits || []) {
      map.set(s.user_id, s.share_paise);
    }
    return map;
  }, [splitPreview.splits]);

  const toggleParticipant = (userId) => {
    setSelectedIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!title.trim()) {
      setError('Expense title is required.');
      return;
    }
    if (totalAmountPaise <= 0) {
      setError('Amount must be greater than zero.');
      return;
    }
    if (!paidBy) {
      setError('Select who paid for this expense.');
      return;
    }
    if (selectedIds.length === 0) {
      setError('Select at least one participant.');
      return;
    }
    if (!splitPreview.valid) {
      setError(splitPreview.error || 'Please verify split values.');
      return;
    }

    setSubmitting(true);
    try {
      let receiptPath = expense?.receipt_path || null;
      if (receiptFile) {
        receiptPath = await uploadReceiptFile({
          groupId: group.id,
          userId: user.id,
          file: receiptFile,
        });
      }

      if (isEditing) {
        await updateExpense({
          expenseId: expense.id,
          title: title.trim(),
          amountPaise: totalAmountPaise,
          paidBy,
          expenseDate,
          category,
          description: description.trim(),
          notes: notes.trim(),
          splitMethod,
          splits: splitPreview.splits,
          receiptPath,
          isRecurring,
          recurrenceInterval,
        });
        toast.success(`Updated expense "${title.trim()}".`);
      } else {
        await createExpense({
          groupId: group.id,
          title: title.trim(),
          amountPaise: totalAmountPaise,
          paidBy,
          expenseDate,
          category,
          description: description.trim(),
          notes: notes.trim(),
          splitMethod,
          splits: splitPreview.splits,
          receiptPath,
          isRecurring,
          recurrenceInterval,
        });
        toast.success(`Added expense "${title.trim()}".`);
      }
      onSaved?.();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Expense' : 'Add New Expense'}
      subtitle={`Group: ${group?.name || ''}`}
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Expense Title <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Dinner at Meghana Foods, Cab to Airport"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Amount ({group?.currency || 'INR'}) <span className="text-rose-500">*</span>
            </label>
            <input
              type="number"
              required
              min="0.01"
              step="0.01"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder="1000.00"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold tabular-nums focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Paid By <span className="text-rose-500">*</span>
            </label>
            <select
              value={paidBy}
              onChange={(e) => setPaidBy(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            >
              {selectableMembers.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.fullName} {m.usn ? `(${m.usn})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">Date</label>
            <input
              type="date"
              required
              value={expenseDate}
              onChange={(e) => setExpenseDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Description <span className="text-xs font-normal text-slate-400">(optional)</span>
            </label>
            <input
              type="text"
              maxLength={250}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief summary"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Notes <span className="text-xs font-normal text-slate-400">(optional)</span>
            </label>
            <input
              type="text"
              maxLength={250}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Bill reference or remarks"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>
        </div>

        {/* Split Method Tabs */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Split Configuration</h3>
              <p className="text-xs text-slate-500">
                Exact paise arithmetic guarantees shares always equal total.
              </p>
            </div>
            <div className="flex gap-1 rounded-xl bg-slate-200/70 p-1">
              {SPLIT_METHODS.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => setSplitMethod(m.value)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    splitMethod === m.value
                      ? 'bg-white text-brand-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {m.label.replace(' Split', '')}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between text-xs">
            <span className="font-medium text-slate-600">
              Participants ({selectedIds.length} selected)
            </span>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setSelectedIds(selectableMembers.map((m) => m.userId))}
                className="font-semibold text-brand-600 hover:underline"
              >
                Select all
              </button>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="font-medium text-slate-500 hover:underline"
              >
                Clear
              </button>
            </div>
          </div>

          <div className="mt-2.5 max-h-60 space-y-2 overflow-y-auto pr-1">
            {selectableMembers.map((m) => {
              const checked = selectedIds.includes(m.userId);
              const computedSharePaise = previewMap.get(m.userId) ?? 0;

              return (
                <div
                  key={m.userId}
                  className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2 transition ${
                    checked ? 'border-brand-200 bg-white' : 'border-slate-200/70 bg-slate-100/60 opacity-70'
                  }`}
                >
                  <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleParticipant(m.userId)}
                      className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                    />
                    <Avatar name={m.fullName} color={m.avatarColor} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">{m.fullName}</p>
                      <p className="text-[11px] text-slate-500">{m.usn}</p>
                    </div>
                  </label>

                  {checked && (
                    <div className="flex items-center gap-2 shrink-0">
                      {splitMethod === 'equal' && (
                        <span className="text-sm font-bold text-slate-900 tabular-nums">
                          {totalAmountPaise > 0
                            ? formatCurrency(computedSharePaise, group?.currency, {
                                alwaysDecimals: computedSharePaise % 100 !== 0,
                              })
                            : '—'}
                        </span>
                      )}

                      {splitMethod === 'unequal' && (
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={unequalAmounts[m.userId] ?? ''}
                          onChange={(e) =>
                            setUnequalAmounts((prev) => ({
                              ...prev,
                              [m.userId]: e.target.value,
                            }))
                          }
                          placeholder="0.00"
                          className="w-28 rounded-lg border border-slate-300 px-2.5 py-1.5 text-right text-sm font-semibold tabular-nums focus:border-brand-500 focus:outline-none"
                        />
                      )}

                      {splitMethod === 'percentage' && (
                        <div className="flex items-center gap-2">
                          <div className="relative">
                            <input
                              type="number"
                              min="0"
                              max="100"
                              step="0.01"
                              value={percentages[m.userId] ?? ''}
                              onChange={(e) =>
                                setPercentages((prev) => ({
                                  ...prev,
                                  [m.userId]: e.target.value,
                                }))
                              }
                              placeholder="0"
                              className="w-20 rounded-lg border border-slate-300 py-1.5 pl-2 pr-6 text-right text-sm font-semibold tabular-nums focus:border-brand-500 focus:outline-none"
                            />
                            <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                              %
                            </span>
                          </div>
                          {totalAmountPaise > 0 && splitPreview.valid && (
                            <span className="w-20 text-right text-xs font-medium text-slate-600 tabular-nums">
                              {formatCurrency(computedSharePaise, group?.currency)}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {totalAmountPaise > 0 && selectedIds.length > 0 && !splitPreview.valid && splitPreview.error && (
            <p className="mt-2.5 text-xs font-semibold text-rose-600">{splitPreview.error}</p>
          )}
        </div>

        {/* Receipt & Recurring */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Receipt Attachment <span className="text-xs font-normal text-slate-400">(Image / PDF)</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-600 hover:border-brand-400 hover:bg-brand-50/40">
              <Upload className="h-4 w-4 text-brand-600" />
              <span className="truncate">
                {receiptFile
                  ? receiptFile.name
                  : expense?.receipt_path
                    ? 'Replace existing receipt'
                    : 'Upload receipt (max 5 MB)'}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                className="hidden"
                onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
              />
            </label>
          </div>

          <div className="flex flex-col justify-center">
            <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                checked={isRecurring}
                onChange={(e) => setIsRecurring(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-brand-600"
              />
              <Repeat className="h-4 w-4 text-slate-400" />
              Recurring Expense
            </label>
            {isRecurring && (
              <select
                value={recurrenceInterval}
                onChange={(e) => setRecurrenceInterval(e.target.value)}
                className="mt-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
              >
                <option value="weekly">Repeats Weekly</option>
                <option value="monthly">Repeats Monthly</option>
              </select>
            )}
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            {isEditing ? 'Save Changes' : 'Add Expense'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
