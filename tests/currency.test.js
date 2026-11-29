import { describe, expect, it } from 'vitest';
import { formatCurrency, paiseToRupees, rupeesToPaise } from '../src/utils/currency';

describe('Currency & Indian Number Formatting', () => {
  it('converts rupees to exact integer paise without floating point drift', () => {
    expect(rupeesToPaise('1000')).toBe(100000);
    expect(rupeesToPaise('333.34')).toBe(33334);
    expect(rupeesToPaise(19.99)).toBe(1999);
    expect(paiseToRupees(33334)).toBe(333.34);
  });

  it('formats INR with Indian grouping commas', () => {
    expect(formatCurrency(12345600, 'INR')).toBe('₹1,23,456');
    expect(formatCurrency(33334, 'INR')).toBe('₹333.34');
    expect(formatCurrency(50000, 'INR')).toBe('₹500');
  });
});
