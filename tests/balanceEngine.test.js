import { describe, expect, it } from 'vitest';
import { computeGroupBalances } from '../src/utils/balanceEngine';

describe('Balance Engine & Settlement Optimizer', () => {
  const members = [
    { user_id: 'g', status: 'active', role: 'owner', profiles: { full_name: 'Gururaj', usn: '1BY24AI049' } },
    { user_id: 'r', status: 'active', role: 'member', profiles: { full_name: 'Rahul', usn: '1BY24AI050' } },
    { user_id: 'a', status: 'left', role: 'member', profiles: { full_name: 'Aditya', usn: '1BY24AI051' } },
  ];

  it('computes net balances, maintains zero-sum even with former members, and optimizes payments', () => {
    const expenses = [
      { id: 'e1', amount_paise: 90000, paid_by: 'g' }, // Gururaj paid ₹900
    ];
    const splits = [
      { expense_id: 'e1', user_id: 'g', share_paise: 30000 },
      { expense_id: 'e1', user_id: 'r', share_paise: 30000 },
      { expense_id: 'e1', user_id: 'a', share_paise: 30000 },
    ];
    const settlements = [
      // Aditya paid Gururaj ₹100
      { id: 's1', payer_id: 'a', receiver_id: 'g', amount_paise: 10000, is_reversed: false },
      // Reversed settlement must be ignored
      { id: 's2', payer_id: 'r', receiver_id: 'g', amount_paise: 30000, is_reversed: true },
    ];

    const result = computeGroupBalances({ members, expenses, splits, settlements });

    expect(result.zeroSumCheckPaise).toBe(0);
    expect(result.totalGroupSpendingPaise).toBe(90000);

    const byId = Object.fromEntries(
      result.memberBalances.map((m) => [m.userId, m.netBalancePaise])
    );

    // Gururaj: paid 900 - share 300 - received 100 = +500 (50000 paise)
    expect(byId.g).toBe(50000);
    // Rahul: paid 0 - share 300 = -300 (-30000 paise)
    expect(byId.r).toBe(-30000);
    // Aditya: paid 0 - share 300 + paid settlement 100 = -200 (-20000 paise)
    expect(byId.a).toBe(-20000);

    expect(result.suggestedSettlements).toHaveLength(2);
    expect(result.suggestedSettlements).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ fromUserId: 'r', toUserId: 'g', amountPaise: 30000 }),
        expect.objectContaining({ fromUserId: 'a', toUserId: 'g', amountPaise: 20000 }),
      ])
    );
  });
});
