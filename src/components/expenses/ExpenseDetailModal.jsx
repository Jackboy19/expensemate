import { useEffect, useState } from 'react';
import { Calendar, FileText, MessageSquare, Paperclip, Repeat, Send, Tag } from 'lucide-react';
import { Modal } from '../common/Modal';
import { Badge } from '../common/Badge';
import { Avatar } from '../common/Avatar';
import { Button } from '../common/Button';
import { formatCurrency } from '../../utils/currency';
import { formatDate, formatRelativeTime } from '../../utils/date';
import {
  addExpenseComment,
  fetchExpenseComments,
  getReceiptSignedUrl,
} from '../../services/expenseService';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';

export function ExpenseDetailModal({ isOpen, onClose, expense, currency = 'INR', memberMap }) {
  const { user } = useAuth();
  const toast = useToast();

  const [receiptUrl, setReceiptUrl] = useState(null);
  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState('');
  const [posting, setPosting] = useState(false);

  useEffect(() => {
    if (!isOpen || !expense) return;
    setReceiptUrl(null);
    setComments([]);

    if (expense.receipt_path) {
      getReceiptSignedUrl(expense.receipt_path)
        .then(setReceiptUrl)
        .catch(() => {});
    }

    fetchExpenseComments(expense.id)
      .then(setComments)
      .catch(() => {});
  }, [isOpen, expense]);

  if (!expense) return null;

  const payer = memberMap.get(expense.paid_by);
  const splits = expense.expense_splits || [];

  const handlePostComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setPosting(true);
    try {
      const created = await addExpenseComment({
        expenseId: expense.id,
        groupId: expense.group_id,
        userId: user.id,
        content: commentText,
      });
      setComments((prev) => [...prev, created]);
      setCommentText('');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setPosting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={expense.title} maxWidth="max-w-xl">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-50 p-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Total Amount</p>
            <p className="mt-0.5 text-2xl font-extrabold text-slate-900 tabular-nums">
              {formatCurrency(expense.amount_paise, currency)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge tone="brand">
              <Tag className="h-3 w-3" /> {expense.category}
            </Badge>
            <Badge tone="neutral">{expense.split_method.toUpperCase()} SPLIT</Badge>
            {expense.is_recurring && (
              <Badge tone="warning">
                <Repeat className="h-3 w-3" /> {expense.recurrence_interval}
              </Badge>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 p-3">
            <Avatar name={payer?.fullName} color={payer?.avatarColor} size="sm" />
            <div>
              <p className="text-[11px] font-medium text-slate-500">Paid By</p>
              <p className="font-semibold text-slate-900">
                {payer?.fullName || 'Member'}{' '}
                {payer?.usn && <span className="text-xs font-normal text-slate-500">({payer.usn})</span>}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 p-3">
            <Calendar className="h-5 w-5 text-brand-600" />
            <div>
              <p className="text-[11px] font-medium text-slate-500">Expense Date</p>
              <p className="font-semibold text-slate-900">{formatDate(expense.expense_date)}</p>
            </div>
          </div>
        </div>

        {(expense.description || expense.notes) && (
          <div className="space-y-1.5 rounded-xl border border-slate-200 p-3.5 text-sm">
            {expense.description && (
              <p className="text-slate-700">
                <span className="font-semibold text-slate-900">Description:</span> {expense.description}
              </p>
            )}
            {expense.notes && (
              <p className="flex items-start gap-1.5 text-slate-600">
                <FileText className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <span>
                  <span className="font-semibold text-slate-900">Notes:</span> {expense.notes}
                </span>
              </p>
            )}
          </div>
        )}

        <div>
          <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
            Participant Shares ({splits.length})
          </h4>
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            {splits.map((sp) => {
              const member = memberMap.get(sp.user_id);
              return (
                <div key={sp.id || sp.user_id} className="flex items-center justify-between px-3.5 py-2.5">
                  <div className="flex items-center gap-2.5">
                    <Avatar name={member?.fullName} color={member?.avatarColor} size="sm" />
                    <div>
                      <p className="text-sm font-medium text-slate-900">
                        {member?.fullName || 'Former Member'}
                        {member?.status !== 'active' && (
                          <span className="ml-1.5 text-[10px] uppercase text-slate-400">
                            ({member?.status})
                          </span>
                        )}
                      </p>
                      {member?.usn && <p className="text-xs text-slate-500">{member.usn}</p>}
                    </div>
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="text-sm font-bold text-slate-900">
                      {formatCurrency(sp.share_paise, currency)}
                    </p>
                    {sp.percentage !== null && sp.percentage !== undefined && (
                      <p className="text-[11px] text-slate-500">{Number(sp.percentage)}%</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {expense.receipt_path && (
          <div className="rounded-xl border border-slate-200 p-3.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                <Paperclip className="h-4 w-4 text-brand-600" /> Receipt Attachment
              </span>
              {receiptUrl && (
                <a
                  href={receiptUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-semibold text-brand-600 hover:underline"
                >
                  Open full file
                </a>
              )}
            </div>
            {receiptUrl && !expense.receipt_path.toLowerCase().endsWith('.pdf') && (
              <img
                src={receiptUrl}
                alt="Expense receipt"
                className="mt-3 max-h-56 w-full rounded-xl object-contain bg-slate-50"
              />
            )}
          </div>
        )}

        {/* Comments */}
        <div className="border-t border-slate-100 pt-4">
          <h4 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
            <MessageSquare className="h-3.5 w-3.5" /> Comments ({comments.length})
          </h4>
          <div className="max-h-44 space-y-2 overflow-y-auto">
            {comments.length === 0 ? (
              <p className="text-xs text-slate-400">No comments yet. Ask a question or add a note.</p>
            ) : (
              comments.map((c) => (
                <div key={c.id} className="rounded-xl bg-slate-50 px-3 py-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-800">
                      {c.author?.full_name || 'Member'}
                    </span>
                    <span className="text-slate-400">{formatRelativeTime(c.created_at)}</span>
                  </div>
                  <p className="mt-1 text-slate-700">{c.content}</p>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handlePostComment} className="mt-3 flex gap-2">
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Write a comment..."
              maxLength={500}
              className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-brand-500 focus:outline-none"
            />
            <Button type="submit" size="sm" loading={posting} icon={Send}>
              Post
            </Button>
          </form>
        </div>
      </div>
    </Modal>
  );
}
