import { describe, expect, it } from 'vitest';
import { computePension, type PensionInput } from '../pension';

const contrib60 = {
  effectiveRatio: 0.6,
  ratioClamped: false,
  averageIndex: 0.6,
  futureMonths: 0,
  totalMonths: 360,
  accountAtRetirement: 130550.4,
  accountContribTotal: 130550.4,
  pooledContribTotal: 195825.6,
  personalCashTotal: 326376,
  pastPersonalCash: 326376,
  futurePersonalCash: 0,
  totalContribTotal: 326376,
};

const base: PensionInput = {
  contributions: contrib60,
  retirementAge: 60,
  lifeExpectancy: 80,
  assumptions: { baseGrowth: 0, accountRate: 0, pensionAdjust: 0 },
  pensionBaseAtRetirement: 7555,
  identity: 'flexible',
};

describe('computePension', () => {
  it('matches the static 60% fixture', () => {
    const r = computePension(base);
    expect(r.basicMonthly).toBeCloseTo(1813.2, 1);
    expect(r.accountMonthly).toBeCloseTo(939.2, 1);
    expect(r.totalMonthly).toBeCloseTo(2752.4, 1);
    expect(r.accountExhaustAge).toBeCloseTo(60 + 139 / 12, 6);
  });

  it('matches the static 100% fixture', () => {
    const r = computePension({
      ...base,
      contributions: {
        ...contrib60,
        effectiveRatio: 1,
        averageIndex: 1,
        accountAtRetirement: 217584,
        accountContribTotal: 217584,
        pooledContribTotal: 326376,
        personalCashTotal: 543960,
        totalContribTotal: 543960,
      },
    });
    expect(r.basicMonthly).toBeCloseTo(2266.5, 1);
    expect(r.accountMonthly).toBeCloseTo(1565.4, 1);
    expect(r.totalMonthly).toBeCloseTo(3831.9, 1);
  });

  it('computes cumulative payout and break-even ages', () => {
    const r = computePension(base);
    expect(r.cumulativeToLife).toBeCloseTo(r.totalMonthly * 12 * 20, 0);
    expect(r.pooledBreakEvenAge).toBeCloseTo(60 + 195825.6 / 1813.2 / 12, 2);
    expect(r.totalBreakEvenAge).toBeCloseTo(60 + 326376 / 2752.4 / 12, 2);
    expect(r.valuePerExtraYear).toBeCloseTo(2752.4 * 12, 0);
  });

  it('calculates inheritable balance before and after account exhaustion', () => {
    const early = computePension({ ...base, lifeExpectancy: 65 });
    expect(early.inheritanceAtLife).toBeCloseTo(130550.4 - 60 * early.accountMonthly, 0);

    const late = computePension({ ...base, lifeExpectancy: 90 });
    expect(late.inheritanceAtLife).toBe(0);
  });

  it('handles a lifespan at or before retirement without NaN', () => {
    const r = computePension({ ...base, lifeExpectancy: 55 });
    expect(r.cumulativeToLife).toBe(0);
    expect(r.monthlyAtLife).toBe(0);
    expect(r.valuePerExtraYear).toBe(0);
    expect(r.inheritanceAtLife).toBeCloseTo(130550.4, 0);
    expect(Number.isNaN(r.totalMonthly)).toBe(false);
  });

  it('returns null break-even lines for employees', () => {
    const r = computePension({ ...base, identity: 'employee' });
    expect(r.pooledBreakEvenAge).toBeNull();
    expect(r.totalBreakEvenAge).toBeNull();
  });

  it('builds a yearly cumulative series through age 100', () => {
    const r = computePension(base);
    expect(r.series[0]).toEqual({ age: 60, cumulative: 0 });
    expect(r.series.at(-1)?.age).toBe(100);
    expect(r.series).toHaveLength(41);
  });

  it('returns null recovery ages when there are no contributions', () => {
    const r = computePension({
      ...base,
      contributions: {
        ...contrib60,
        averageIndex: 0,
        totalMonths: 0,
        accountAtRetirement: 0,
        accountContribTotal: 0,
        pooledContribTotal: 0,
        personalCashTotal: 0,
        totalContribTotal: 0,
      },
    });
    expect(r.pooledBreakEvenAge).toBeNull();
    expect(r.totalBreakEvenAge).toBeNull();
    expect(Number.isNaN(r.totalMonthly)).toBe(false);
  });
});
