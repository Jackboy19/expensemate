import { formatCurrency, rupeesToPaise } from './currency';

/**
 * Equal split in integer paise.
 * Remainder paise are distributed 1 paisa at a time to the first `remainder`
 * participants so the sum always equals totalAmountPaise exactly.
 *
 * Example: 100000 paise (₹1,000) across 3 -> [33334, 33333, 33333]
 */
export function calculateEqualSplits(totalAmountPaise, participantIds) {
  if (!Number.isInteger(totalAmountPaise) || totalAmountPaise <= 0) {
    return { valid: false, error: 'Expense amount must be greater than zero.', splits: [] };
  }
  if (!Array.isArray(participantIds) || participantIds.length === 0) {
    return { valid: false, error: 'Select at least one participant.', splits: [] };
  }

  const count = participantIds.length;
  const baseShare = Math.floor(totalAmountPaise / count);
  const remainder = totalAmountPaise % count;

  const splits = participantIds.map((userId, idx) => ({
    user_id: userId,
    share_paise: baseShare + (idx < remainder ? 1 : 0),
    percentage: null,
  }));

  return { valid: true, error: null, splits };
}

/**
 * Unequal split where exact rupee amounts are supplied per participant.
 */
export function calculateUnequalSplits(
  totalAmountPaise,
  participantIds,
  amountsByUser,
  currencyCode = 'INR'
) {
  if (!Number.isInteger(totalAmountPaise) || totalAmountPaise <= 0) {
    return { valid: false, error: 'Expense amount must be greater than zero.', splits: [] };
  }
  if (!Array.isArray(participantIds) || participantIds.length === 0) {
    return { valid: false, error: 'Select at least one participant.', splits: [] };
  }

  const splits = [];
  let sumPaise = 0;

  for (const userId of participantIds) {
    const rawVal = amountsByUser[userId];
    const numVal = Number(rawVal === '' || rawVal === undefined ? 0 : rawVal);
    if (!Number.isFinite(numVal) || numVal < 0) {
      return { valid: false, error: 'Participant amounts cannot be negative.', splits: [] };
    }
    const sharePaise = rupeesToPaise(numVal);
    sumPaise += sharePaise;
    splits.push({
      user_id: userId,
      share_paise: sharePaise,
      percentage: null,
    });
  }

  const diffPaise = totalAmountPaise - sumPaise;
  if (diffPaise !== 0) {
    const diffText = formatCurrency(Math.abs(diffPaise), currencyCode, { alwaysDecimals: true });
    return {
      valid: false,
      error:
        diffPaise > 0
          ? `Split amounts are short by ${diffText}. Total must equal ${formatCurrency(totalAmountPaise, currencyCode)}.`
          : `Split amounts exceed total by ${diffText}. Total must equal ${formatCurrency(totalAmountPaise, currencyCode)}.`,
      splits,
      diffPaise,
    };
  }

  return { valid: true, error: null, splits, diffPaise: 0 };
}

/**
 * Percentage split using Largest Remainder (Hamilton) allocation in integer paise
 * so the total of share_paise always equals totalAmountPaise exactly.
 */
export function calculatePercentageSplits(totalAmountPaise, participantIds, percentsByUser) {
  if (!Number.isInteger(totalAmountPaise) || totalAmountPaise <= 0) {
    return { valid: false, error: 'Expense amount must be greater than zero.', splits: [] };
  }
  if (!Array.isArray(participantIds) || participantIds.length === 0) {
    return { valid: false, error: 'Select at least one participant.', splits: [] };
  }

  const entries = [];
  let totalPct = 0;

  for (const userId of participantIds) {
    const rawPct = percentsByUser[userId];
    const pct = Number(rawPct === '' || rawPct === undefined ? 0 : rawPct);
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
      return { valid: false, error: 'Each percentage must be between 0% and 100%.', splits: [] };
    }
    totalPct += pct;
    const exactPaise = (totalAmountPaise * pct) / 100;
    const floorPaise = Math.floor(exactPaise);
    entries.push({
      user_id: userId,
      percentage: Number(pct.toFixed(4)),
      floorPaise,
      fraction: exactPaise - floorPaise,
    });
  }

  if (Math.abs(totalPct - 100) > 0.01) {
    return {
      valid: false,
      error: `Percentages currently sum to ${totalPct.toFixed(2)}%. They must add up to exactly 100%.`,
      splits: [],
    };
  }

  const allocatedSum = entries.reduce((acc, item) => acc + item.floorPaise, 0);
  let remaining = totalAmountPaise - allocatedSum;

  // Distribute remaining paise to largest fractional remainders
  const sortedByFraction = [...entries].sort((a, b) => b.fraction - a.fraction);
  const bonusSet = new Set();
  for (let i = 0; i < sortedByFraction.length && remaining > 0; i++) {
    bonusSet.add(sortedByFraction[i].user_id);
    remaining -= 1;
  }

  const splits = entries.map((entry) => ({
    user_id: entry.user_id,
    share_paise: entry.floorPaise + (bonusSet.has(entry.user_id) ? 1 : 0),
    percentage: entry.percentage,
  }));

  return { valid: true, error: null, splits };
}
