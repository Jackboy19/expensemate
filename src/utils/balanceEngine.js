/**
 * Computes exact net balances for every group participant using integer paise.
 *
 * Formula:
 *   Net balance = Amount paid - Expense share + Settlements paid - Settlements received
 *
 * Positive netBalancePaise -> member WILL RECEIVE money (YOU GET)
 * Negative netBalancePaise -> member NEEDS TO PAY money (YOU PAY)
 * Zero netBalancePaise     -> member is SETTLED
 *
 * Historical integrity:
 * Includes active, left, and removed members who have expenses, splits, or settlements
 * so past balances remain accurate and the group's sum of net balances always equals 0.
 */
export function computeGroupBalances({
  members = [],
  expenses = [],
  splits = [],
  settlements = [],
}) {
  const ledgerMap = new Map();

  const ensureMember = (userId, fallbackProfile = null) => {
    if (!userId) return null;
    if (!ledgerMap.has(userId)) {
      ledgerMap.set(userId, {
        userId,
        fullName: fallbackProfile?.full_name || 'Former Member',
        usn: fallbackProfile?.usn || '',
        avatarColor: fallbackProfile?.avatar_color || '#64748b',
        status: 'active',
        role: 'member',
        totalPaidPaise: 0,
        totalSharePaise: 0,
        settlementsPaidPaise: 0,
        settlementsReceivedPaise: 0,
        netBalancePaise: 0,
      });
    }
    return ledgerMap.get(userId);
  };

  for (const m of members) {
    const profile = m.profiles || m.profile || {};
    const entry = ensureMember(m.user_id, profile);
    if (entry) {
      entry.fullName = profile.full_name || entry.fullName;
      entry.usn = profile.usn || entry.usn;
      entry.avatarColor = profile.avatar_color || entry.avatarColor;
      entry.status = m.status || 'active';
      entry.role = m.role || 'member';
    }
  }

  let totalGroupSpendingPaise = 0;

  for (const exp of expenses) {
    const amount = Number(exp.amount_paise || 0);
    totalGroupSpendingPaise += amount;
    const payer = ensureMember(exp.paid_by, exp.payer);
    if (payer) {
      payer.totalPaidPaise += amount;
    }
  }

  for (const sp of splits) {
    const share = Number(sp.share_paise || 0);
    const participant = ensureMember(sp.user_id, sp.profile);
    if (participant) {
      participant.totalSharePaise += share;
    }
  }

  for (const st of settlements) {
    if (st.is_reversed) continue;
    const amount = Number(st.amount_paise || 0);
    const payer = ensureMember(st.payer_id, st.payer);
    const receiver = ensureMember(st.receiver_id, st.receiver);
    if (payer) payer.settlementsPaidPaise += amount;
    if (receiver) receiver.settlementsReceivedPaise += amount;
  }

  const memberBalances = Array.from(ledgerMap.values()).map((entry) => {
    const netBalancePaise =
      entry.totalPaidPaise -
      entry.totalSharePaise +
      entry.settlementsPaidPaise -
      entry.settlementsReceivedPaise;

    return {
      ...entry,
      netBalancePaise,
      balanceState:
        netBalancePaise > 0 ? 'GET' : netBalancePaise < 0 ? 'PAY' : 'SETTLED',
    };
  });

  // Sort: active members first, then largest magnitude balances
  memberBalances.sort((a, b) => {
    if (a.status === 'active' && b.status !== 'active') return -1;
    if (a.status !== 'active' && b.status === 'active') return 1;
    return b.netBalancePaise - a.netBalancePaise;
  });

  const zeroSumCheckPaise = memberBalances.reduce(
    (sum, m) => sum + m.netBalancePaise,
    0
  );

  const suggestedSettlements = optimizeSettlements(memberBalances);

  return {
    memberBalances,
    totalGroupSpendingPaise,
    zeroSumCheckPaise,
    suggestedSettlements,
  };
}

/**
 * Greedy minimum-cash-flow settlement algorithm.
 * Matches largest debtor with largest creditor to minimize total number of transactions.
 */
export function optimizeSettlements(memberBalances) {
  const creditors = [];
  const debtors = [];

  for (const m of memberBalances) {
    if (m.netBalancePaise > 0) {
      creditors.push({
        userId: m.userId,
        fullName: m.fullName,
        usn: m.usn,
        avatarColor: m.avatarColor,
        remainingPaise: m.netBalancePaise,
      });
    } else if (m.netBalancePaise < 0) {
      debtors.push({
        userId: m.userId,
        fullName: m.fullName,
        usn: m.usn,
        avatarColor: m.avatarColor,
        remainingPaise: Math.abs(m.netBalancePaise),
      });
    }
  }

  creditors.sort((a, b) => b.remainingPaise - a.remainingPaise);
  debtors.sort((a, b) => b.remainingPaise - a.remainingPaise);

  const transactions = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const settleAmount = Math.min(debtor.remainingPaise, creditor.remainingPaise);

    if (settleAmount > 0) {
      transactions.push({
        fromUserId: debtor.userId,
        fromName: debtor.fullName,
        fromUsn: debtor.usn,
        toUserId: creditor.userId,
        toName: creditor.fullName,
        toUsn: creditor.usn,
        amountPaise: settleAmount,
      });
    }

    debtor.remainingPaise -= settleAmount;
    creditor.remainingPaise -= settleAmount;

    if (debtor.remainingPaise === 0) i += 1;
    if (creditor.remainingPaise === 0) j += 1;
  }

  return transactions;
}
