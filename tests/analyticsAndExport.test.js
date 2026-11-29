import { describe, expect, it } from 'vitest';
import {
  buildCategoryChartData,
  buildMonthlyChartData,
} from '../src/services/analyticsService';

describe('Analytics Chart Aggregations', () => {
  const sampleExpenses = [
    { category: 'Food', amount_paise: 50000, expense_date: '2026-10-05' },
    { category: 'Food', amount_paise: 25000, expense_date: '2026-10-18' },
    { category: 'Travel', amount_paise: 120000, expense_date: '2026-11-02' },
  ];

  it('aggregates expenses by category sorted by highest spend', () => {
    const result = buildCategoryChartData(sampleExpenses);
    expect(result).toHaveLength(2);
    expect(result[0]).toMatchObject({
      category: 'Travel',
      amountPaise: 120000,
      amountRupees: 1200,
    });
    expect(result[1]).toMatchObject({
      category: 'Food',
      amountPaise: 75000,
      amountRupees: 750,
    });
  });

  it('aggregates expenses chronologically by month', () => {
    const result = buildMonthlyChartData(sampleExpenses);
    expect(result).toHaveLength(2);
    expect(result[0].monthKey).toBe('2026-10');
    expect(result[0].amountPaise).toBe(75000);
    expect(result[1].monthKey).toBe('2026-11');
    expect(result[1].amountPaise).toBe(120000);
  });
});
