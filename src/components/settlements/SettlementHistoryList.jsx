import { useMemo, useState } from 'react';
import { ArrowRight, Download, HandCoins, RotateCcw, Search } from 'lucide-react';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { EmptyState } from '../common/EmptyState';
import { Modal } from '../common/Modal';
import { formatCurrency } from '../../utils/currency';
import { formatDate, formatDateTime } from '../../utils/date';
import { exportSettlementsToCsv } from '../../utils/csvExport';
import { reverseSettlement } from '../../services/settlementService';
import { useToast } from '../../contexts/ToastContext';

export function SettlementHistoryList({
  group,
  settlements = [],
  memberMap,
  onRecordPayment,
  onRefresh,
}) {
  const toast = useToast();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [reverseTarget, setReverseTarget] = useState(null);
  const [reversalReason, setReversalReason] = useState('');
  const [reversing, setReversing] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return settlements.filter((st) => {
      if (statusFilter === 'ACTIVE' && st.is_reversed) return false;
      if (statusFilter === 'REVERSED' && !st.is_reversed) return false;
      if (q) {
        const payer = memberMap.get(st.payer_id)?.fullName || '';
        const receiver = memberMap.get(st.receiver_id)?.fullName || '';
        const hay = `${payer} ${receiver} ${st.note || ''} ${st.reversal_reason || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [settlements, statusFilter, search, memberMap]);

  const handleConfirmReverse = async (e) => {
    e.preventDefault();
    if (!reverseTarget) return;
    setReversing(true);
    try {
      await reverseSettlement({
        settlementId: reverseTarget.id,
        reason: reversalReason.trim() || 'Incorrect payment entry',
      });
      toast.success('Settlement reversed and audit log updated.');
      setReverseTarget(null);
      setReversalReason('');
      onRefresh?.();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setReversing(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search settlements by member or note..."
            className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm focus:border-brand-500 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="ALL">All Settlements</option>
            <option value="ACTIVE">Completed Only</option>
            <option value="REVERSED">Reversed Only</option>
          </select>
          <Button
            variant="secondary"
            size="sm"
            icon={Download}
            onClick={() => exportSettlementsToCsv(group.name, filtered, memberMap, group.currency)}
            disabled={filtered.length === 0}
          >
            CSV
          </Button>
          <Button size="sm" icon={HandCoins} onClick={onRecordPayment}>
            Record Payment
          </Button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={HandCoins}
          title={settlements.length === 0 ? 'No settlements recorded yet' : 'No matching settlements'}
          description="Record payments when members pay each other back. Every settlement and reversal is audited."
          action={
            settlements.length === 0 ? (
              <Button icon={HandCoins} onClick={onRecordPayment}>
                Record First Payment
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
          <div className="divide-y divide-slate-100">
            {filtered.map((st) => {
              const payer = memberMap.get(st.payer_id);
              const receiver = memberMap.get(st.receiver_id);
              return (
                <div
                  key={st.id}
                  className={`flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between ${
                    st.is_reversed ? 'bg-slate-50/70 opacity-75' : ''
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-bold text-slate-900">{payer?.fullName || 'Member'}</span>
                      <ArrowRight className="h-4 w-4 text-slate-400" />
                      <span className="font-bold text-slate-900">{receiver?.fullName || 'Member'}</span>
                      {st.is_reversed ? (
                        <Badge tone="warning">Reversed</Badge>
                      ) : (
                        <Badge tone="success">Completed</Badge>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">
                      Date: {formatDate(st.settlement_date)}
                      {st.note ? ` · Note: ${st.note}` : ''}
                    </p>
                    {st.is_reversed && (
                      <p className="text-xs font-medium text-amber-700">
                        Reversed on {formatDateTime(st.reversed_at)} — {st.reversal_reason}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-3 sm:justify-end">
                    <span
                      className={`text-base font-extrabold tabular-nums ${
                        st.is_reversed ? 'line-through text-slate-400' : 'text-emerald-600'
                      }`}
                    >
                      {formatCurrency(st.amount_paise, group.currency)}
                    </span>

                    {!st.is_reversed && (
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={RotateCcw}
                        onClick={() => setReverseTarget(st)}
                      >
                        Reverse
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <Modal
        isOpen={Boolean(reverseTarget)}
        onClose={() => setReverseTarget(null)}
        title="Reverse Settlement"
        subtitle="Settlements are never silently deleted. Reversing keeps an auditable trail and restores balances."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleConfirmReverse} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Reason for Reversal <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              maxLength={200}
              value={reversalReason}
              onChange={(e) => setReversalReason(e.target.value)}
              placeholder="e.g., Duplicate payment entry / Wrong amount"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setReverseTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={reversing}>
              Confirm Reversal
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
