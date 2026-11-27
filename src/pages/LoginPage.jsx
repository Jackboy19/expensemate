import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Hash, LogIn } from 'lucide-react';
import { AuthLayout } from '../layouts/AuthLayout';
import { PasswordInput } from '../components/auth/PasswordInput';
import { Button } from '../components/common/Button';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { getLoginCooldownSeconds } from '../services/authService';
import { normalizeUsn } from '../utils/usn';

export function LoginPage() {
  const { login, isAuthenticated } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [usn, setUsn] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [cooldown, setCooldown] = useState(getLoginCooldownSeconds());

  const redirectTo = location.state?.from?.pathname || '/dashboard';

  useEffect(() => {
    if (isAuthenticated) {
      navigate(redirectTo, { replace: true });
    }
  }, [isAuthenticated, navigate, redirectTo]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown(getLoginCooldownSeconds());
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const result = await login({ usn, password });
      toast.success(`Welcome back, ${result.profile.full_name}!`);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err.message);
      setCooldown(getLoginCooldownSeconds());
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in with your University Seat Number (USN) and password."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            {error}
          </div>
        )}

        <div>
          <label htmlFor="login-usn" className="mb-1.5 block text-sm font-medium text-slate-700">
            USN (University Seat Number)
          </label>
          <div className="relative">
            <Hash className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="login-usn"
              type="text"
              required
              autoComplete="username"
              value={usn}
              onChange={(e) => setUsn(e.target.value)}
              placeholder="e.g., 1BY24AI049"
              className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3.5 font-mono text-sm uppercase text-slate-900 placeholder:normal-case placeholder:font-sans placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>
          {usn.trim() && (
            <p className="mt-1 text-[11px] text-slate-500">
              Normalized USN: <span className="font-mono font-semibold">{normalizeUsn(usn)}</span>
            </p>
          )}
        </div>

        <PasswordInput
          id="login-password"
          label="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
        />

        <Button
          type="submit"
          className="w-full"
          size="lg"
          icon={LogIn}
          loading={submitting}
          disabled={cooldown > 0}
        >
          {cooldown > 0 ? `Try again in ${cooldown}s` : 'Sign In'}
        </Button>

        <p className="pt-2 text-center text-sm text-slate-600">
          New to ExpenseMate?{' '}
          <Link to="/register" className="font-semibold text-brand-600 hover:text-brand-700">
            Create an account
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
