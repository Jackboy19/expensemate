import { assertSupabaseConfigured } from '../lib/supabase';
import { toUserFriendlyError } from '../lib/errors';
import { normalizeUsn, usnToAuthIdentifier, validateUsn } from '../utils/usn';

const RATE_LIMIT_KEY = 'expensemate_login_attempts';
const MAX_ATTEMPTS = 5;
const BASE_LOCK_MS = 30 * 1000;

function getAttemptState() {
  try {
    const raw = sessionStorage.getItem(RATE_LIMIT_KEY);
    return raw ? JSON.parse(raw) : { count: 0, lockedUntil: 0 };
  } catch {
    return { count: 0, lockedUntil: 0 };
  }
}

function setAttemptState(state) {
  try {
    sessionStorage.setItem(RATE_LIMIT_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues
  }
}

export function getLoginCooldownSeconds() {
  const state = getAttemptState();
  if (!state.lockedUntil) return 0;
  const remaining = Math.ceil((state.lockedUntil - Date.now()) / 1000);
  return remaining > 0 ? remaining : 0;
}

function recordFailedLoginAttempt() {
  const state = getAttemptState();
  const nextCount = (state.count || 0) + 1;
  let lockedUntil = 0;
  if (nextCount >= MAX_ATTEMPTS) {
    const multiplier = Math.pow(2, nextCount - MAX_ATTEMPTS);
    lockedUntil = Date.now() + Math.min(BASE_LOCK_MS * multiplier, 5 * 60 * 1000);
  }
  setAttemptState({ count: nextCount, lockedUntil });
}

function resetLoginAttempts() {
  setAttemptState({ count: 0, lockedUntil: 0 });
}

export async function checkUsnAvailable(rawUsn) {
  const supabase = assertSupabaseConfigured();
  const { valid, normalized, error } = validateUsn(rawUsn);
  if (!valid) throw new Error(error);

  const { data, error: rpcError } = await supabase.rpc('check_usn_available', {
    p_usn: normalized,
  });

  if (rpcError) {
    throw new Error(toUserFriendlyError(rpcError, 'Could not verify USN availability.'));
  }

  return { available: Boolean(data), normalizedUsn: normalized };
}

export async function fetchProfile(userId) {
  const supabase = assertSupabaseConfigured();
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, usn, normalized_usn, avatar_color, created_at, updated_at')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    throw new Error(toUserFriendlyError(error, 'Failed to load user profile.'));
  }
  return data;
}

export async function registerWithUsn({ fullName, usn, password }) {
  const supabase = assertSupabaseConfigured();
  const cleanName = (fullName || '').trim();
  if (cleanName.length < 2) {
    throw new Error('Full Name must be at least 2 characters.');
  }

  const { valid, normalized, error: usnErr } = validateUsn(usn);
  if (!valid) throw new Error(usnErr);

  // Pre-check USN uniqueness before creating auth user
  const { available } = await checkUsnAvailable(normalized);
  if (!available) {
    throw new Error(`USN "${normalized}" is already registered. Please sign in instead.`);
  }

  const authIdentifier = usnToAuthIdentifier(normalized);

  const { data, error } = await supabase.auth.signUp({
    email: authIdentifier,
    password,
    options: {
      data: {
        full_name: cleanName,
        usn: normalized,
        normalized_usn: normalized,
      },
    },
  });

  if (error) {
    throw new Error(toUserFriendlyError(error, 'Registration failed. Please try again.'));
  }

  if (!data?.user) {
    throw new Error('Registration could not be completed. Please try again.');
  }

  // If Supabase project still has "Confirm email" enabled, session will be null
  if (!data.session) {
    throw new Error(
      'Account created, but email confirmation is still enabled in Supabase Auth. Disable "Confirm email" in Supabase Dashboard -> Authentication -> Providers -> Email so USN registration works immediately.'
    );
  }

  const profile = await fetchProfile(data.user.id);
  if (!profile) {
    await supabase.auth.signOut();
    throw new Error('Profile setup failed during registration. Please try again.');
  }

  resetLoginAttempts();
  return { user: data.user, session: data.session, profile };
}

export async function loginWithUsn({ usn, password }) {
  const supabase = assertSupabaseConfigured();

  const cooldown = getLoginCooldownSeconds();
  if (cooldown > 0) {
    throw new Error(`Too many failed login attempts. Please wait ${cooldown} seconds before trying again.`);
  }

  const { valid, normalized, error: usnErr } = validateUsn(usn);
  if (!valid) throw new Error(usnErr);

  const authIdentifier = usnToAuthIdentifier(normalized);

  const { data, error } = await supabase.auth.signInWithPassword({
    email: authIdentifier,
    password,
  });

  if (error) {
    recordFailedLoginAttempt();
    throw new Error(toUserFriendlyError(error, 'Invalid USN or password.'));
  }

  const profile = await fetchProfile(data.user.id);
  if (!profile) {
    await supabase.auth.signOut();
    throw new Error('Your profile record could not be found. Please contact support or register again.');
  }

  resetLoginAttempts();
  return { user: data.user, session: data.session, profile };
}

export async function logoutUser() {
  const supabase = assertSupabaseConfigured();
  const { error } = await supabase.auth.signOut();
  if (error) {
    throw new Error(toUserFriendlyError(error, 'Failed to sign out.'));
  }
}

export async function updateUserProfile({ userId, fullName, avatarColor }) {
  const supabase = assertSupabaseConfigured();
  const cleanName = (fullName || '').trim();
  if (cleanName.length < 2) {
    throw new Error('Full Name must be at least 2 characters.');
  }

  const { data, error } = await supabase
    .from('profiles')
    .update({
      full_name: cleanName,
      avatar_color: avatarColor,
    })
    .eq('id', userId)
    .select('id, full_name, usn, normalized_usn, avatar_color, created_at, updated_at')
    .single();

  if (error) {
    throw new Error(toUserFriendlyError(error, 'Failed to update profile.'));
  }
  return data;
}

export async function changeUserPassword({ usn, currentPassword, newPassword }) {
  const supabase = assertSupabaseConfigured();
  const normalized = normalizeUsn(usn);
  const authIdentifier = usnToAuthIdentifier(normalized);

  // Re-verify current password before permitting change
  const { error: verifyErr } = await supabase.auth.signInWithPassword({
    email: authIdentifier,
    password: currentPassword,
  });

  if (verifyErr) {
    throw new Error('Current password is incorrect.');
  }

  const { error } = await supabase.auth.updateUser({
    password: newPassword,
  });

  if (error) {
    throw new Error(toUserFriendlyError(error, 'Failed to update password.'));
  }
}
