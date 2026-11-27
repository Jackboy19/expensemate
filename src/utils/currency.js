import { CURRENCIES } from '../lib/constants';

export function getCurrencyMeta(currencyCode = 'INR') {
  return CURRENCIES.find((c) => c.code === currencyCode) || CURRENCIES[0];
}

/**
 * Safely converts a rupee/currency decimal value or string into integer paise.
 */
export function rupeesToPaise(amount) {
  if (amount === null || amount === undefined || amount === '') return 0;
  const cleaned = typeof amount === 'string' ? amount.replace(/,/g, '').trim() : amount;
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100);
}

/**
 * Converts integer paise back to a decimal number in major currency units.
 */
export function paiseToRupees(paise) {
  return Number(paise || 0) / 100;
}

/**
 * Formats integer paise using Indian numbering (e.g., ₹1,23,456 or ₹333.34)
 * or the configured group currency locale.
 */
export function formatCurrency(
  paise,
  currencyCode = 'INR',
  { alwaysDecimals = false, absolute = false } = {}
) {
  const safePaise = Math.round(Number(paise || 0));
  const targetPaise = absolute ? Math.abs(safePaise) : safePaise;
  const meta = getCurrencyMeta(currencyCode);
  const hasFraction = targetPaise % 100 !== 0;

  const formatter = new Intl.NumberFormat(meta.locale, {
    style: 'currency',
    currency: meta.code,
    minimumFractionDigits: alwaysDecimals || hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  });

  return formatter.format(targetPaise / 100);
}

/**
 * Formats an integer paise number in Indian comma grouping without currency symbol.
 */
export function formatNumberIN(paise) {
  const safePaise = Math.round(Number(paise || 0));
  const hasFraction = safePaise % 100 !== 0;
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(safePaise / 100);
}
