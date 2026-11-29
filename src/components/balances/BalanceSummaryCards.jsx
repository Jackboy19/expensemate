import { ArrowDownLeft, ArrowUpRight, CheckCircle2, Scale } from 'lucide-react';
import { Card } from '../common/Card';
import { formatCurrency } from '../../utils/currency';

export function BalanceSummaryCards({ myBalance, balances, currency = 'INR' }) {
  const net = myBalance?.netBalancePaise || 0;

  let positionTitle = 'You are all settled';
  let positionTone = 'border-slate-200 bg-white';
  let PositionIcon = CheckCircle2;
  let iconBg = 'bg-slate-100 text-slate-600';

  if (net > 0) {
    positionTitle = `You will receive ${formatCurrency(net, currency)}`;
    positionTone = 'border-emerald-200 bg-emerald-50/40';
    PositionIcon = ArrowDownLeft;
    iconBg = 'bg-emerald-100 text-emerald-700';
  } else if (net < 0) {
    positionTitle = `You need to pay ${formatCurrency(Math.abs(net), currency)}`;
    positionTone = 'border-rose-200 bg-rose-50/40';
    PositionIcon = ArrowUpRight;
    iconBg = 'bg-rose-100 text-rose-700';
  }

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      <Card className={`md:col-span-2 ${positionTone}`}>
        <div className="flex items-center gap-4">
          <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${iconBg}`}>
            <PositionIcon className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Your Group Position
            </p>
            <h3 className="mt-0.5 text-xl font-extrabold text-slate-900 sm:text-2xl">
              {positionTitle}
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              Paid {formatCurrency(myBalance?.totalPaidPaise || 0, currency)} · Share{' '}
              {formatCurrency(myBalance?.totalSharePaise || 0, currency)} · Net settlements{' '}
              {formatCurrency(
                (myBalance?.settlementsPaidPaise || 0) - (myBalance?.settlementsReceivedPaise || 0),
                currency
              )}
            </p>
          </div>
        </div>
      </Card>

      <Card>
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
            <Scale className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Ledger Integrity
            </p>
            <p className="mt-0.5 text-lg font-bold text-slate-900 tabular-nums">
              {balances.zeroSumCheckPaise === 0 ? 'Balanced (0.00)' : 'Check Ledger'}
            </p>
            <p className="text-xs text-slate-500">
              {balances.suggestedSettlements.length}{' '}
              {balances.suggestedSettlements.length === 1 ? 'payment' : 'payments'} to settle all
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}
