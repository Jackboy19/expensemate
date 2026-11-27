import { ArrowRight, Crown, Users, Clock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card } from '../common/Card';
import { Badge } from '../common/Badge';
import { formatCurrency } from '../../utils/currency';
import { formatRelativeTime } from '../../utils/date';

export function GroupCard({ group }) {
  const net = Number(group.userNetBalancePaise || 0);
  const initials = (group.name || 'GR')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

  return (
    <Card hover className="flex flex-col justify-between">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-violet-600 text-sm font-bold text-white shadow-sm">
              {initials}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="truncate text-base font-bold text-slate-900">{group.name}</h3>
                {group.myRole === 'owner' && (
                  <span title="Group Owner" className="text-amber-500">
                    <Crown className="h-4 w-4" />
                  </span>
                )}
              </div>
              <p className="flex items-center gap-1.5 text-xs text-slate-500">
                <Users className="h-3.5 w-3.5" />
                {group.activeMemberCount} {group.activeMemberCount === 1 ? 'member' : 'members'}
              </p>
            </div>
          </div>

          {net > 0 ? (
            <Badge tone="success">YOU GET</Badge>
          ) : net < 0 ? (
            <Badge tone="danger">YOU PAY</Badge>
          ) : (
            <Badge tone="neutral">SETTLED</Badge>
          )}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
              Group Spend
            </p>
            <p className="mt-0.5 text-sm font-bold text-slate-900 tabular-nums">
              {formatCurrency(group.totalSpendingPaise, group.currency)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
              Your Position
            </p>
            <p
              className={`mt-0.5 text-sm font-bold tabular-nums ${
                net > 0 ? 'text-emerald-600' : net < 0 ? 'text-rose-600' : 'text-slate-600'
              }`}
            >
              {net === 0
                ? 'All settled'
                : formatCurrency(Math.abs(net), group.currency)}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <div className="flex min-w-0 items-center gap-1.5 text-xs text-slate-500">
          <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <span className="truncate">{group.lastActivitySummary}</span>
          <span className="shrink-0 text-slate-400">· {formatRelativeTime(group.lastActivityAt)}</span>
        </div>

        <Link
          to={`/groups/${group.id}`}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-700 transition hover:bg-brand-100"
        >
          Open <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </Card>
  );
}
