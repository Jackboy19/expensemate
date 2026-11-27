import { describe, expect, it } from 'vitest';
import {
  evaluatePasswordStrength,
  normalizeUsn,
  usnToAuthIdentifier,
  validateUsn,
} from '../src/utils/usn';

describe('USN normalization, validation & auth identifier mapping', () => {
  it('normalizes casing and removes internal/surrounding spaces', () => {
    expect(normalizeUsn(' 1by24 ai 049 ')).toBe('1BY24AI049');
    expect(normalizeUsn('1BY24AI049')).toBe('1BY24AI049');
  });

  it('supports arbitrary institutional USN formats without assuming one pattern', () => {
    expect(validateUsn('1BY24AI049').valid).toBe(true);
    expect(validateUsn('2024/CSE/007').valid).toBe(true);
    expect(validateUsn('MIT-2026-CS_12').valid).toBe(true);
    expect(validateUsn('A').valid).toBe(false);
    expect(validateUsn('   ').valid).toBe(false);
  });

  it('maps normalized USNs deterministically to synthetic auth identifiers', () => {
    expect(usnToAuthIdentifier('1BY24AI049')).toBe('1by24ai049@expensemate.invalid');
    expect(usnToAuthIdentifier(' 1by24 ai 049 ')).toBe('1by24ai049@expensemate.invalid');

    const slashA = usnToAuthIdentifier('2024/CS-01');
    const slashB = usnToAuthIdentifier('2024-CS-01');
    expect(slashA).toContain('@expensemate.invalid');
    expect(slashA).not.toBe(slashB);
  });

  it('evaluates password strength accurately', () => {
    expect(evaluatePasswordStrength('abc').score).toBe(1);
    expect(evaluatePasswordStrength('StrongPass@2026').score).toBe(4);
    expect(evaluatePasswordStrength('StrongPass@2026').label).toBe('Strong');
  });
});
