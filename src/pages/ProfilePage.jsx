import { useState } from 'react';
import { KeyRound, Save, ShieldCheck, User } from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { Avatar } from '../components/common/Avatar';
import { PasswordInput } from '../components/auth/PasswordInput';
import { PasswordStrengthMeter } from '../components/auth/PasswordStrengthMeter';
import { AVATAR_COLORS } from '../lib/constants';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { changeUserPassword, updateUserProfile } from '../services/authService';
import { formatDate } from '../utils/date';

export function ProfilePage() {
  const { profile, user, setProfile } = useAuth();
  const toast = useToast();

  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [avatarColor, setAvatarColor] = useState(profile?.avatar_color || AVATAR_COLORS[0]);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const updated = await updateUserProfile({
        userId: user.id,
        fullName,
        avatarColor,
      });
      setProfile(updated);
      toast.success('Profile updated successfully.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.error('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      toast.error('New passwords do not match.');
      return;
    }

    setSavingPassword(true);
    try {
      await changeUserPassword({
        usn: profile.usn,
        currentPassword,
        newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      toast.success('Password updated successfully.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <AppLayout>
      <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Profile &amp; Account Security
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage your ExpenseMate identity, avatar preference, and password.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Profile Settings */}
          <Card>
            <div className="mb-5 flex items-center gap-4">
              <Avatar name={fullName || profile?.full_name} color={avatarColor} size="xl" />
              <div>
                <h2 className="text-lg font-bold text-slate-900">{profile?.full_name}</h2>
                <p className="font-mono text-xs font-semibold text-brand-600">{profile?.usn}</p>
                <p className="mt-0.5 text-xs text-slate-400">
                  Member since {formatDate(profile?.created_at)}
                </p>
              </div>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Full Name
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3.5 text-sm focus:border-brand-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  USN (Locked Unique Identifier)
                </label>
                <input
                  type="text"
                  disabled
                  value={profile?.usn || ''}
                  className="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 font-mono text-sm text-slate-600"
                />
                <p className="mt-1 text-xs text-slate-400">
                  Your USN is permanently bound to your account to keep group ledgers consistent.
                </p>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Avatar Color
                </label>
                <div className="flex flex-wrap gap-2.5">
                  {AVATAR_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setAvatarColor(color)}
                      className={`h-8 w-8 rounded-full transition-transform ${
                        avatarColor === color
                          ? 'scale-110 ring-2 ring-brand-600 ring-offset-2'
                          : 'hover:scale-105'
                      }`}
                      style={{ backgroundColor: color }}
                      aria-label={`Select color ${color}`}
                    />
                  ))}
                </div>
              </div>

              <Button type="submit" icon={Save} loading={savingProfile}>
                Save Profile
              </Button>
            </form>
          </Card>

          {/* Password Change */}
          <Card>
            <div className="mb-5 flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                <KeyRound className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">Change Password</h2>
                <p className="text-xs text-slate-500">
                  Verify your current password before setting a new one.
                </p>
              </div>
            </div>

            <form onSubmit={handleChangePassword} className="space-y-4">
              <PasswordInput
                id="cur-pw"
                label="Current Password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                autoComplete="current-password"
              />

              <div>
                <PasswordInput
                  id="new-pw"
                  label="New Password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  autoComplete="new-password"
                />
                <PasswordStrengthMeter password={newPassword} />
              </div>

              <PasswordInput
                id="confirm-new-pw"
                label="Confirm New Password"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                autoComplete="new-password"
                error={
                  confirmNewPassword && newPassword !== confirmNewPassword
                    ? 'Passwords do not match.'
                    : ''
                }
              />

              <Button type="submit" icon={ShieldCheck} loading={savingPassword}>
                Update Password
              </Button>
            </form>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}
