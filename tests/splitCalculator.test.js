import { describe, expect, it } from 'vitest';
import {
  calculateEqualSplits,
  calculatePercentageSplits,
  calculateUnequalSplits,
} from '../src/utils/splitCalculator';

describe('Split Calculator (Integer Paise)', () => {
  it('splits ₹1,000 among 3 participants into ₹333.34, ₹333.33, ₹333.33', () => {
    const res = calculateEqualSplits(100000, ['u1', 'u2', 'u3']);
    expect(res.valid).toBe(true);
    expect(res.splits.map((s) => s.share_paise)).toEqual([33334, 33333, 33333]);
    const total = res.splits.reduce((acc, s) => acc + s.share_paise, 0);
    expect(total).toBe(100000);
  });

  it('validates unequal splits sum matches total exactly', () => {
    const bad = calculateUnequalSplits(100000, ['u1', 'u2'], { u1: '600', u2: '350' });
    expect(bad.valid).toBe(false);
    expect(bad.error).toContain('short by');

    const good = calculateUnequalSplits(100000, ['u1', 'u2'], { u1: '600.50', u2: '399.50' });
    expect(good.valid).toBe(true);
    expect(good.splits.map((s) => s.share_paise)).toEqual([60050, 39950]);
  });

  it('splits percentages using largest-remainder so total paise always equals expense total', () => {
    const res = calculatePercentageSplits(100000, ['u1', 'u2', 'u3'], {
      u1: '33.33',
      u2: '33.33',
      u3: '33.34',
    });
    expect(res.valid).toBe(true);
    const total = res.splits.reduce((acc, s) => acc + s.share_paise, 0);
    expect(total).toBe(100000);

    const invalidPct = calculatePercentageSplits(100000, ['u1', 'u2'], { u1: '50', u2: '40' });
    expect(invalidPct.valid).toBe(false);
  });
});
