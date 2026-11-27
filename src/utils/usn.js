/**
 * Normalizes any institution's USN by removing all whitespace and uppercasing.
 * Example: " 1by24 ai 049 " -> "1BY24AI049"
 */
export function normalizeUsn(rawUsn) {
  if (!rawUsn || typeof rawUsn !== 'string') return '';
  return rawUsn.replace(/\s+/g, '').toUpperCase();
}

/**
 * Validates a USN without assuming a specific college/institution format.
 */
export function validateUsn(rawUsn) {
  const normalized = normalizeUsn(rawUsn);
  if (!normalized) {
    return { valid: false, normalized, error: 'USN is required.' };
  }
  if (normalized.length < 2) {
    return { valid: false, normalized, error: 'USN must be at least 2 characters.' };
  }
  if (normalized.length > 40) {
    return { valid: false, normalized, error: 'USN must be 40 characters or fewer.' };
  }
  if (!/^[A-Z0-9._/-]+$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'USN may only contain letters, numbers, hyphens (-), slashes (/), dots (.), or underscores (_).',
    };
  }
  return { valid: true, normalized, error: null };
}

/**
 * Deterministically maps any normalized USN into an internal synthetic auth
 * identifier for Supabase Auth. Never displayed in the UI.
 *
 * Standard alphanumeric USNs map cleanly to e.g. 1by24ai049@expensemate.invalid,
 * while institution USNs with slashes/dots are injectively hex-escaped so any
 * format remains RFC-valid and collision-free.
 */
export function usnToAuthIdentifier(rawUsn) {
  const normalized = normalizeUsn(rawUsn);
  if (!normalized) return '';

  const lower = normalized.toLowerCase();
  let localPart;

  if (/^[a-z0-9]+$/.test(lower)) {
    localPart = lower;
  } else {
    localPart =
      'u_' +
      Array.from(lower)
        .map((ch) => {
          if (/[a-z0-9]/.test(ch)) return ch;
          return `_${ch.charCodeAt(0).toString(16)}_`;
        })
        .join('');
  }

  return `${localPart}@expensemate.invalid`;
}

/**
 * Evaluates password strength and returns actionable criteria feedback.
 */
export function evaluatePasswordStrength(password = '') {
  const checks = {
    length: password.length >= 8,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    number: /[0-9]/.test(password),
    special: /[^A-Za-z0-9]/.test(password),
  };

  const passedCount = Object.values(checks).filter(Boolean).length;

  let score = 0;
  let label = 'Too short';
  let color = 'bg-slate-200';
  let textColor = 'text-slate-500';

  if (password.length > 0 && password.length < 8) {
    score = 1;
    label = 'Weak (min 8 chars)';
    color = 'bg-rose-500';
    textColor = 'text-rose-600';
  } else if (passedCount <= 2) {
    score = 1;
    label = 'Weak';
    color = 'bg-rose-500';
    textColor = 'text-rose-600';
  } else if (passedCount === 3) {
    score = 2;
    label = 'Fair';
    color = 'bg-amber-500';
    textColor = 'text-amber-600';
  } else if (passedCount === 4) {
    score = 3;
    label = 'Good';
    color = 'bg-indigo-500';
    textColor = 'text-indigo-600';
  } else if (passedCount === 5) {
    score = 4;
    label = 'Strong';
    color = 'bg-emerald-500';
    textColor = 'text-emerald-600';
  }

  return { score, label, color, textColor, checks };
}
