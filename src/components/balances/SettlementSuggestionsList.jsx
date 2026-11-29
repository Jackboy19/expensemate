import { ArrowRight, CheckCircle2, HandCoins } from 'lucide-react';
import { Card } from '../common/Card';
import { Button } from '../common/Button';
import { formatCurrency } from '../../utils/currency';

export function SettlementSuggestionsList({
  suggestions = [],
  currency = 'INR',
  onSettleSuggestion = null,
}) {
  return (
    <Card>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h3 className="text-base font-bold text-slate-900">Suggested Settlements</h3>
          <p className="text-xs text-slate-500">
            Optimized payment plan to settle all balances in the fewest transfers
          </p>
        </div>
      </div>

      {suggestions.length === 0 ? (
        <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 text-sm text-emerald-800">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
          <span>Everyone in this group is completely settled! No payments pending.</span>
        </div>
      ) : (
        <div className="space-y-2.5">
          {suggestions.map((s, idx) => (
            <div
              key={`${s.fromUserId}_${s.toUserId}_${idx}`}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3"
            >
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="font-bold text-rose-700">{s.fromName}</span>
                <ArrowRight className="h-4 w-4 text-slate-400" />
                <span className="font-bold text-emerald-700">{s.toName}</span>
                <span className="ml-1 rounded-lg bg-white px-2.5 py-0.5 font-extrabold text-slate-900 shadow-2xs tabular-nums">
                  {formatCurrency(s.amountPaise, currency)}
                </span>
              </div>

              {onSettleSuggestion && (
                <Button
                  size="sm"
                  variant="secondary"
                  icon={HandCoins}
                  onClick={() => onSettleSuggestion(s)}
                >
                  Record Payment
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
