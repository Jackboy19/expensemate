/**
 * Translates raw Supabase, PostgreSQL, Auth, and Network errors into safe,
 * user-friendly messages. Never exposes raw stack traces or synthetic emails.
 */
export function toUserFriendlyError(err, fallback = 'Something went wrong. Please try again.') {
  if (!err) return fallback;

  const rawMsg = typeof err === 'string' ? err : err.message || err.error_description || '';
  const code = err?.code || '';
  const status = err?.status || err?.statusCode || 0;
  const lower = rawMsg.toLowerCase();

  // Never leak synthetic email domains to users
  if (lower.includes('@expensemate.invalid')) {
    if (lower.includes('already') || lower.includes('exists') || lower.includes('registered')) {
      return 'This USN is already registered. Please sign in instead.';
    }
    return 'Unable to authenticate with this USN. Please check your credentials and try again.';
  }

  // Network / connectivity errors
  if (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('network request failed') ||
    lower.includes('load failed')
  ) {
    return 'Unable to reach the server. Please check your internet connection and retry.';
  }

  // Rate limits
  if (status === 429 || lower.includes('too many requests') || lower.includes('rate limit')) {
    return 'Too many attempts detected. Please wait a minute before trying again.';
  }

  // Duplicate USN / Unique violations
  if (
    code === '23505' ||
    lower.includes('duplicate key') ||
    lower.includes('already registered') ||
    lower.includes('user already registered')
  ) {
    return 'This USN is already registered. Please log in or use a different USN.';
  }

  // Auth invalid credentials
  if (lower.includes('invalid login credentials')) {
    return 'Invalid USN or password. Please check your details and try again.';
  }

  if (lower.includes('email not confirmed')) {
    return 'Account verification is enabled on the Supabase project. Please disable "Confirm email" in Supabase Auth settings.';
  }

  // RLS / Permission errors
  if (code === '42501' || lower.includes('row-level security') || lower.includes('permission denied')) {
    return 'You do not have permission to perform this action.';
  }

  // Foreign key / restrict errors
  if (code === '23503' || lower.includes('foreign key')) {
    return 'This record is linked to existing group data and cannot be removed directly.';
  }

  // Known clean business validation errors raised by our SQL RPCs
  if (
    rawMsg &&
    !lower.includes('pg_') &&
    !lower.includes('syntax error') &&
    !lower.includes('relation "') &&
    !lower.includes('column "') &&
    !lower.includes('stack')
  ) {
    return rawMsg;
  }

  return fallback;
}

export function isRetryableNetworkError(err) {
  const msg = (typeof err === 'string' ? err : err?.message || '').toLowerCase();
  return (
    msg.includes('failed to fetch') ||
    msg.includes('network') ||
    msg.includes('timeout') ||
    msg.includes('connection')
  );
}
