import { Avatar } from '../common/Avatar';
import { Badge } from '../common/Badge';
import { Card } from '../common/Card';
import { formatCurrency } from '../../utils/currency';

export function MemberBalancesTable({
  memberBalances = [],
  currentUserId,
  currency = 'INR',
}) {
  return (
    <Card padding="p-0" className="overflow-hidden">
      <div className="border-b border-slate-100 px-5 py-4">
        <h3 className="text-base font-bold text-slate-900">Member Balances</h3>
        <p className="text-xs text-slate-500">
          Net balance = Amount paid − Expense share + Settlements paid − Settlements received
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[600px] text-left text-sm">
          <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-5 py-3">Member</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Amount</th>
              <th className="px-4 py-3 text-right">Total Paid</th>
              <th className="px-5 py-3 text-right">Total Share</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {memberBalances.map((m) => {
              const isMe = m.userId === currentUserId;
              const absAmount = Math.abs(m.netBalancePaise);
              let statusLabel = 'SETTLED';
              let statusTone = 'neutral';
              let amountColor = 'text-slate-600';

              if (m.netBalancePaise > 0) {
                statusLabel = isMe ? 'YOU GET' : 'GETS BACK';
                statusTone = 'success';
                amountColor = 'text-emerald-600';
              } else if (m.netBalancePaise < 0) {
                statusLabel = isMe ? 'YOU PAY' : 'OWES';
                statusTone = 'danger';
                amountColor = 'text-rose-600';
              }

              return (
                <tr key={m.userId} className={isMe ? 'bg-brand-50/30' : 'hover:bg-slate-50/70'}>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <Avatar name={m.fullName} color={m.avatarColor} size="sm" />
                      <div>
                        <p className="font-semibold text-slate-900">
                          {m.fullName} {isMe && <span className="text-xs font-bold text-brand-600">(You)</span>}
                        </p>
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          {m.usn && <span>{m.usn}</span>}
                          {m.status !== 'active' && (
                            <Badge tone="warning" className="text-[10px]">
                              {m.status === 'left' ? 'Left group' : 'Removed'}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <Badge tone={statusTone}>{statusLabel}</Badge>
                  </td>
                  <td className={`px-4 py-3.5 text-right font-extrabold tabular-nums ${amountColor}`}>
                    {absAmount === 0 ? 'Settled' : formatCurrency(absAmount, currency)}
                  </td>
                  <td className="px-4 py-3.5 text-right text-slate-600 tabular-nums">
                    {formatCurrency(m.totalPaidPaise, currency)}
                  </td>
                  <td className="px-5 py-3.5 text-right text-slate-600 tabular-nums">
                    {formatCurrency(m.totalSharePaise, currency)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
