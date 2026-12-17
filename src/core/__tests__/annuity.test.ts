import { describe, expect, it } from 'vitest';
import { getAnnuityMonths } from '../annuity';

describe('getAnnuityMonths', () => {
  it('returns table values for exact ages', () => {
    expect(getAnnuityMonths(50)).toBe(195);
    expect(getAnnuityMonths(60)).toBe(139);
    expect(getAnnuityMonths(63)).toBe(117);
    expect(getAnnuityMonths(70)).toBe(56);
  });

  it('floors fractional ages', () => {
    expect(getAnnuityMonths(60.9)).toBe(139);
    expect(getAnnuityMonths(63.5)).toBe(117);
  });

  it('clamps outside 40-70', () => {
    expect(getAnnuityMonths(35)).toBe(233);
    expect(getAnnuityMonths(75)).toBe(56);
  });
});
