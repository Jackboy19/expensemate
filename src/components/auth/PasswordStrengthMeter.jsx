import { Check, Circle } from 'lucide-react';
import { evaluatePasswordStrength } from '../../utils/usn';

export function PasswordStrengthMeter({ password }) {
  if (!password) return null;
  const { score, label, color, textColor, checks } = evaluatePasswordStrength(password);

  const items = [
    { key: 'length', text: 'At least 8 characters' },
    { key: 'upper', text: 'Uppercase letter (A-Z)' },
    { key: 'lower', text: 'Lowercase letter (a-z)' },
    { key: 'number', text: 'Number (0-9)' },
    { key: 'special', text: 'Special character (!@#$)' },
  ];

  return (
    <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50/80 p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs font-medium text-slate-600">Password strength</span>
        <span className={`text-xs font-semibold ${textColor}`}>{label}</span>
      </div>
      <div className="grid grid-cols-4 gap-1.5">
        {[1, 2, 3, 4].map((step) => (
          <div
            key={step}
            className={`h-1.5 rounded-full transition-colors ${
              score >= step ? color : 'bg-slate-200'
            }`}
          />
        ))}
      </div>
      <ul className="mt-2.5 grid grid-cols-1 gap-1 sm:grid-cols-2">
        {items.map((item) => {
          const ok = checks[item.key];
          return (
            <li
              key={item.key}
              className={`flex items-center gap-1.5 text-[11px] ${
                ok ? 'text-emerald-700 font-medium' : 'text-slate-500'
              }`}
            >
              {ok ? (
                <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
              ) : (
                <Circle className="h-3 w-3 shrink-0 text-slate-300" />
              )}
              {item.text}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
