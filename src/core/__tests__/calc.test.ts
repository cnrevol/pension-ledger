import { describe, expect, it } from 'vitest';
import { calculate } from '../calc';
import { REGIONS } from '../../data/regions';

const base = {
  regionId: 'ln' as const,
  identity: 'flexible' as const,
  sex: 'male' as const,
  birth: '1966-01',
  paidYears: 30,
  pastRatio: 0.6,
  accountBalance: 130550.4,
  ratio: 0.6,
  futureRatio: 0.6,
  futureYears: 0,
  lifeExpectancy: 80,
  assumptions: { baseGrowth: 0, accountRate: 0, pensionAdjust: 0 },
  today: '2026-01-01',
};

describe('calculate', () => {
  it('runs the static fixture end to end', () => {
    const r = calculate(base, REGIONS);
    expect(r.currentAge).toBeCloseTo(60, 6);
    expect(r.lifeExpectancy).toBe(80);
    expect(r.retirement.age).toBeCloseTo(60 + 4 / 12, 6);
    expect(r.monthly.total).toBeCloseTo(2752.4, 1);
    expect(r.qualification.meets).toBe(true);
    expect(r.fundedYears.total).toBe(30);
    expect(r.formula.annuityMonths).toBe(139);
    expect(r.formula.basic).toBeCloseTo(1813.2, 1);
    expect(r.formula.account).toBeCloseTo(939.2, 1);
    expect(r.formula.total).toBeCloseTo(2752.4, 1);
    expect(r.contributions.accountAtRetirement).toBeCloseTo(130550.4, 0);
  });

  it('honours and clamps a retirement age override', () => {
    const early = calculate({ ...base, retirementAgeOverride: 58 }, REGIONS);
    expect(early.retirement.age).toBe(60);
    expect(early.retirement.overridden).toBe(true);
  });

  it('reports a shortfall and the earliest qualifying extension', () => {
    const r = calculate(
      { ...base, birth: '1970-01', paidYears: 8, futureYears: 5, accountBalance: 30000 },
      REGIONS,
    );
    expect(r.qualification.meets).toBe(false);
    expect(r.qualification.earliestQualifying?.age).toBeGreaterThan(r.retirement.age);
    expect(r.warnings).toContain('below-min-years');
  });

  it('flags the impossible case instead of inventing a pension', () => {
    const r = calculate(
      { ...base, birth: '1966-01', paidYears: 1, futureYears: 1, accountBalance: 5000 },
      REGIONS,
    );
    expect(r.qualification.meets).toBe(false);
    expect(r.qualification.impossible).toBe(true);
    expect(r.qualification.earliestQualifying).toBeUndefined();
  });

  it('warns when a custom payment is clamped', () => {
    const r = calculate({ ...base, monthlyPayment: 999999 }, REGIONS);
    expect(r.warnings).toContain('ratio-clamped');
  });

  it('warns when lifespan is before retirement', () => {
    const r = calculate({ ...base, lifeExpectancy: 55 }, REGIONS);
    expect(r.warnings).toContain('life-before-retirement');
    expect(r.cumulative.toLife).toBe(0);
  });
});
