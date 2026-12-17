import { describe, expect, it } from 'vitest';
import {
  legalRetirementAge,
  minimumContributionYears,
  retirementAgeBounds,
  retirementDate,
} from '../retirement';

describe('legalRetirementAge', () => {
  it('does not delay cohorts before the reform starts', () => {
    expect(legalRetirementAge('male', '1964-12')).toBe(60);
  });

  it('delays male cohorts one month per four months', () => {
    expect(legalRetirementAge('male', '1965-01')).toBeCloseTo(60 + 1 / 12, 6);
    expect(legalRetirementAge('male', '1965-04')).toBeCloseTo(60 + 1 / 12, 6);
    expect(legalRetirementAge('male', '1965-05')).toBeCloseTo(60 + 2 / 12, 6);
  });

  it('caps male at 63', () => {
    expect(legalRetirementAge('male', '1976-08')).toBeCloseTo(62 + 11 / 12, 6);
    expect(legalRetirementAge('male', '1976-09')).toBe(63);
    expect(legalRetirementAge('male', '1990-01')).toBe(63);
  });

  it('handles female55 and female50 cohorts', () => {
    expect(legalRetirementAge('female55', '1970-01')).toBeCloseTo(55 + 1 / 12, 6);
    expect(legalRetirementAge('female55', '1981-09')).toBe(58);
    expect(legalRetirementAge('female50', '1975-01')).toBeCloseTo(50 + 1 / 12, 6);
    expect(legalRetirementAge('female50', '1984-12')).toBe(55);
  });
});

describe('retirementDate', () => {
  it('adds the age in months to the birth month', () => {
    expect(retirementDate('1965-01', 60 + 1 / 12)).toBe('2025-02');
    expect(retirementDate('1988-03', 63)).toBe('2051-03');
  });
});

describe('minimumContributionYears', () => {
  it('follows the 15 to 20 schedule', () => {
    expect(minimumContributionYears(2029)).toBe(15);
    expect(minimumContributionYears(2030)).toBe(15.5);
    expect(minimumContributionYears(2035)).toBe(18);
    expect(minimumContributionYears(2039)).toBe(20);
    expect(minimumContributionYears(2050)).toBe(20);
  });
});

describe('retirementAgeBounds', () => {
  it('allows minus/plus three years but not below the original age', () => {
    expect(retirementAgeBounds('male', '1988-03')).toEqual({ legal: 63, min: 60, max: 66 });
    expect(retirementAgeBounds('male', '1964-12')).toEqual({ legal: 60, min: 60, max: 63 });
  });
});
