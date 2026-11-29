import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { formatCurrency, paiseToRupees, rupeesToPaise } from '../../utils/currency';
import { todayIsoDate } from '../../utils/date';
import { recordSettlement } from '../../services/settlementService';
import { useToast } from '../../contexts/ToastContext';

export function RecordSettlementModal({
  isOpen,
  onClose,
  group,
  members = [],
  suggestedSettlement = null,
  suggestedList = [],
  onSaved,
}) {
  const toast = useToast();

  const [payerId, setPayerId] = useState('');
  const [receiverId, setReceiverId] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [settlementDate, setSettlementDate] = useState(todayIsoDate());
  const [note, setNote] = useState('');
  const [confirmOverpayment, setConfirmOverpayment] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setConfirmOverpayment(false);
    setSettlementDate(todayIsoDate());
    setNote('');

    if (suggestedSettlement) {
      setPayerId(suggestedSettlement.fromUserId);
      setReceiverId(suggestedSettlement.toUserId);
      setAmountInput(paiseToRupees(suggestedSettlement.amountPaise).toFixed(2));
    } else {
      const firstActive = members.filter((m) => m.status === 'active');
      setPayerId(firstActive[0]?.userId || members[0]?.userId || '');
      setReceiverId(firstActive[1]?.userId || members[1]?.userId || '');
      setAmountInput('');
    }
  }, [isOpen, suggestedSettlement, members]);

  const amountPaise = rupeesToPaise(amountInput);

  // Determine how much payer currently owes receiver (or payer's total owed / receiver's owed)
  const expectedPairPaise = useMemo(() => {
    const match = suggestedList.find(
      (s) => s.fromUserId === payerId && s.toUserId === receiverId
    );
    if (match) return match.amountPaise;

    const payerBal = members.find((m) => m.userId === payerId)?.netBalancePaise || 0;
    const receiverBal = members.find((m) => m.userId === receiverId)?.netBalancePaise || 0;
    if (payerBal < 0 && receiverBal > 0) {
      return Math.min(Math.abs(payerBal), receiverBal);
    }
    return 0;
  }, [suggestedList, members, payerId, receiverId]);

  const isOverpayment = amountPaise > 0 && amountPaise > expectedPairPaise;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!payerId || !receiverId) {
      setError('Select both payer and receiver.');
      return;
    }
    if (payerId === receiverId) {
      setError('Payer and receiver must be different members.');
      return;
    }
    if (amountPaise <= 0) {
      setError('Payment amount must be greater than zero.');
      return;
    }
    if (isOverpayment && !confirmOverpayment) {
      setError(
        expectedPairPaise === 0
          ? 'The selected payer does not currently owe this receiver. Tick the confirmation checkbox below if you still want to record this overpayment.'
          : `This payment exceeds the suggested owed amount (${formatCurrency(
              expectedPairPaise,
              group.currency
            )}). Tick the confirmation checkbox below to record an overpayment.`
      );
      return;
    }

    setSubmitting(true);
    try {
      await recordSettlement({
        groupId: group.id,
        payerId,
        receiverId,
        amountPaise,
        settlementDate,
        note: note.trim(),
      });
      toast.success('Payment recorded and group balances updated!');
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
      title="Record Settlement Payment"
      subtitle="Log a direct payment between two group members."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">Payer (Who Paid)</label>
            <select
              value={payerId}
              onChange={(e) => {
                setPayerId(e.target.value);
                setConfirmOverpayment(false);
              }}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
            >
              {members.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.fullName} ({m.usn})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Receiver (Who Received)
            </label>
            <select
              value={receiverId}
              onChange={(e) => {
                setReceiverId(e.target.value);
                setConfirmOverpayment(false);
              }}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
            >
              {members.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.fullName} ({m.usn})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Amount ({group?.currency || 'INR'})
            </label>
            <input
              type="number"
              required
              min="0.01"
              step="0.01"
              value={amountInput}
              onChange={(e) => {
                setAmountInput(e.target.value);
                setConfirmOverpayment(false);
              }}
              placeholder="0.00"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-bold tabular-nums focus:border-brand-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">Payment Date</label>
            <input
              type="date"
              required
              value={settlementDate}
              onChange={(e) => setSettlementDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">
            Note <span className="text-xs font-normal text-slate-400">(optional, e.g., UPI Ref)</span>
          </label>
          <input
            type="text"
            maxLength={200}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Paid via GPay / PhonePe / Cash"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-brand-500 focus:outline-none"
          />
        </div>

        {isOverpayment && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div>
                <p className="font-semibold">Overpayment Warning</p>
                <p className="mt-0.5">
                  Expected owed amount between these members is{' '}
                  <strong>{formatCurrency(expectedPairPaise, group.currency)}</strong>.
                </p>
                <label className="mt-2 flex cursor-pointer items-center gap-2 font-semibold">
                  <input
                    type="checkbox"
                    checked={confirmOverpayment}
                    onChange={(e) => setConfirmOverpayment(e.target.checked)}
                    className="h-4 w-4 rounded border-amber-400 text-amber-600"
                  />
                  Confirm recording this overpayment
                </label>
              </div>
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            Record Payment
          </Button>
        </div>
      </form>
    </Modal>
  );
}
