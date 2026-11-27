import { Wallet, ShieldCheck, PieChart, Users } from 'lucide-react';
import { APP_NAME, APP_TAGLINE } from '../lib/constants';
import { useAuth } from '../contexts/AuthContext';

export function AuthLayout({ children, title, subtitle }) {
  const { isConfigured } = useAuth();

  return (
    <div className="min-h-screen bg-slate-50 lg:grid lg:grid-cols-12">
      {/* Left Branding Panel (Desktop) */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-navy-900 p-10 text-white lg:col-span-5 lg:flex xl:p-14">
        <div className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-brand-600/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-violet-600/25 blur-3xl" />

        <div className="relative z-10">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-violet-600 shadow-lg">
              <Wallet className="h-6 w-6 text-white" />
            </div>
            <div>
              <span className="text-xl font-extrabold tracking-tight">{APP_NAME}</span>
              <p className="text-xs text-indigo-200">{APP_TAGLINE}</p>
            </div>
          </div>

          <h1 className="mt-12 text-3xl font-extrabold leading-tight tracking-tight xl:text-4xl">
            Transparent group expenses for campus, trips &amp; roommates.
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-300">
            Track shared costs in Indian Rupees, split bills down to the exact paisa, and settle up with minimal transactions.
          </p>

          <div className="mt-10 space-y-5">
            <div className="flex items-start gap-3.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-indigo-300">
                <Users className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold">USN-First Identity</p>
                <p className="text-xs text-slate-400">
                  Register with your Full Name and University Seat Number—no email clutter required.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-indigo-300">
                <PieChart className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold">Zero-Rounding Splits &amp; Analytics</p>
                <p className="text-xs text-slate-400">
                  Equal, unequal, and percentage splits plus real-time category and monthly insights.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-indigo-300">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold">Auditable Settlements</p>
                <p className="text-xs text-slate-400">
                  Optimized payment suggestions and protected PostgreSQL Row Level Security.
                </p>
              </div>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-400">
          Built with React, Tailwind CSS, Supabase PostgreSQL &amp; Recharts.
        </p>
      </div>

      {/* Right Auth Form Panel */}
      <div className="flex min-h-screen flex-col justify-center px-4 py-10 sm:px-6 lg:col-span-7 lg:px-12">
        <div className="mx-auto w-full max-w-md">
          {/* Mobile Brand Header */}
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-violet-600 text-white shadow-sm">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <span className="text-lg font-extrabold text-slate-900">{APP_NAME}</span>
              <p className="text-xs text-slate-500">{APP_TAGLINE}</p>
            </div>
          </div>

          {!isConfigured && (
            <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
              <p className="font-bold">Supabase Configuration Required</p>
              <p className="mt-1 leading-relaxed">
                Set <code className="font-mono font-semibold">VITE_SUPABASE_URL</code> and{' '}
                <code className="font-mono font-semibold">VITE_SUPABASE_ANON_KEY</code> in your{' '}
                <code className="font-mono">.env</code> file (see <code className="font-mono">README.md</code>) to enable registration and database sync.
              </p>
            </div>
          )}

          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-card sm:p-8">
            <div className="mb-6">
              <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">{title}</h2>
              {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
            </div>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
