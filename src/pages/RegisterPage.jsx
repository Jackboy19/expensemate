import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, Hash, User, UserPlus, AlertCircle } from 'lucide-react';
import { AuthLayout } from '../layouts/AuthLayout';
import { PasswordInput } from '../components/auth/PasswordInput';
import { PasswordStrengthMeter } from '../components/auth/PasswordStrengthMeter';
import { Button } from '../components/common/Button';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { checkUsnAvailable } from '../services/authService';
import { validateUsn } from '../utils/usn';

export function RegisterPage() {
  const { register, isAuthenticated, isConfigured } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [usn, setUsn] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [usnStatus, setUsnStatus] = useState(null); // { checking, available, message }
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/dashboard', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const handleUsnBlur = async () => {
    const check = validateUsn(usn);
    if (!usn.trim()) {
      setUsnStatus(null);
      return;
    }
    if (!check.valid) {
      setUsnStatus({ checking: false, available: false, message: check.error });
      return;
    }
    if (!isConfigured) return;

    setUsnStatus({ checking: true, available: null, message: 'Checking USN availability...' });
    try {
      const res = await checkUsnAvailable(check.normalized);
      setUsnStatus({
        checking: false,
        available: res.available,
        message: res.available
          ? `USN "${res.normalizedUsn}" is available.`
          : `USN "${res.normalizedUsn}" is already registered.`,
      });
    } catch {
      setUsnStatus(null);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (fullName.trim().length < 2) {
      setError('Full Name must be at least 2 characters.');
      return;
    }

    const usnCheck = validateUsn(usn);
    if (!usnCheck.valid) {
      setError(usnCheck.error);
      return;
    }

    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await register({
        fullName: fullName.trim(),
        usn: usnCheck.normalized,
        password,
      });
      toast.success(`Welcome to ExpenseMate, ${result.profile.full_name}!`);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Register with your Full Name and USN. No email required."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            {error}
          </div>
        )}

        <div>
          <label htmlFor="reg-name" className="mb-1.5 block text-sm font-medium text-slate-700">
            Full Name
          </label>
          <div className="relative">
            <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="reg-name"
              type="text"
              required
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g., Gururaj Reddy"
              className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>
        </div>

        <div>
          <label htmlFor="reg-usn" className="mb-1.5 block text-sm font-medium text-slate-700">
            USN (University Seat Number)
          </label>
          <div className="relative">
            <Hash className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="reg-usn"
              type="text"
              required
              autoComplete="username"
              value={usn}
              onChange={(e) => {
                setUsn(e.target.value);
                setUsnStatus(null);
              }}
              onBlur={handleUsnBlur}
              placeholder="e.g., 1BY24AI049"
              className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3.5 font-mono text-sm uppercase text-slate-900 placeholder:normal-case placeholder:font-sans placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>
          {usnStatus && (
            <p
              className={`mt-1.5 flex items-center gap-1.5 text-xs font-medium ${
                usnStatus.checking
                  ? 'text-slate-500'
                  : usnStatus.available
                    ? 'text-emerald-600'
                    : 'text-rose-600'
              }`}
            >
              {!usnStatus.checking &&
                (usnStatus.available ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                ))}
              {usnStatus.message}
            </p>
          )}
        </div>

        <div>
          <PasswordInput
            id="reg-password"
            label="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
          />
          <PasswordStrengthMeter password={password} />
        </div>

        <PasswordInput
          id="reg-confirm-password"
          label="Confirm Password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          autoComplete="new-password"
          error={
            confirmPassword && password !== confirmPassword ? 'Passwords do not match.' : ''
          }
        />

        <Button type="submit" className="w-full" size="lg" icon={UserPlus} loading={submitting}>
          Create ExpenseMate Account
        </Button>

        <p className="pt-2 text-center text-sm text-slate-600">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-brand-600 hover:text-brand-700">
            Sign in
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
