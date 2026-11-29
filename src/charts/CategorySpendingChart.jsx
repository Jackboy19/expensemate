import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { PieChart as PieIcon } from 'lucide-react';
import { formatCurrency } from '../utils/currency';

export function CategorySpendingChart({ data = [], currency = 'INR' }) {
  if (!data || data.length === 0) {
    return (
      <div className="flex h-64 flex-col items-center justify-center text-center text-slate-400">
        <PieIcon className="mb-2 h-8 w-8 opacity-50" />
        <p className="text-sm font-medium text-slate-500">No expense data yet</p>
        <p className="text-xs text-slate-400">Add expenses to view category breakdown</p>
      </div>
    );
  }

  const totalPaise = data.reduce((sum, d) => sum + d.amountPaise, 0);

  return (
    <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="amountPaise"
              nameKey="category"
              cx="50%"
              cy="50%"
              innerRadius={52}
              outerRadius={82}
              paddingAngle={2}
            >
              {data.map((entry) => (
                <Cell key={entry.category} fill={entry.color} stroke="#ffffff" strokeWidth={2} />
              ))}
            </Pie>
            <Tooltip
              formatter={(value) => formatCurrency(value, currency)}
              contentStyle={{
                borderRadius: '12px',
                border: '1px solid #e2e8f0',
                boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.1)',
                fontSize: '12px',
              }}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>

      <div className="space-y-2">
        {data.slice(0, 6).map((item) => {
          const pct = totalPaise > 0 ? Math.round((item.amountPaise / totalPaise) * 100) : 0;
          return (
            <div key={item.category} className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
                <span className="truncate font-medium text-slate-700">{item.category}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0 tabular-nums">
                <span className="text-slate-400">{pct}%</span>
                <span className="font-semibold text-slate-900">
                  {formatCurrency(item.amountPaise, currency)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
