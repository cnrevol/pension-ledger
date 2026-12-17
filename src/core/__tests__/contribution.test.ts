import { describe, expect, it } from 'vitest';
import { accumulateContributions } from '../contribution';
import { REGIONS } from '../../data/regions';

const base = {
  region: REGIONS.ln,
  identity: 'flexible' as const,
  birth: '1966-01',
  today: '2026-01-01',
  paidYears: 30,
  pastRatio: 0.6,
  accountBalance: 130550.4,
  ratio: 0.6,
  futureRatio: 0.6,
  futureYears: 0,
  retirementAge: 60,
  assumptions: { baseGrowth: 0, accountRate: 0, pensionAdjust: 0 },
};

describe('accumulateContributions', () => {
  it('matches the static 60% fixture', () => {
    const r = accumulateContributions(base);
    expect(r.averageIndex).toBeCloseTo(0.6, 6);
    expect(r.accountContribTotal).toBeCloseTo(130550.4, 0);
    expect(r.pooledContribTotal).toBeCloseTo(195825.6, 0);
    expect(r.personalCashTotal).toBeCloseTo(326376, 0);
    expect(r.pastPersonalCash).toBeCloseTo(326376, 0);
    expect(r.futurePersonalCash).toBe(0);
    expect(r.totalContribTotal).toBeCloseTo(326376, 0);
    expect(r.accountAtRetirement).toBeCloseTo(130550.4, 0);
  });

  it('matches the static 100% fixture', () => {
    const r = accumulateContributions({
      ...base,
      pastRatio: 1,
      ratio: 1,
      futureRatio: 1,
      accountBalance: 217584,
    });
    expect(r.accountContribTotal).toBeCloseTo(217584, 0);
    expect(r.pooledContribTotal).toBeCloseTo(326376, 0);
    expect(r.personalCashTotal).toBeCloseTo(543960, 0);
    expect(r.accountAtRetirement).toBeCloseTo(217584, 0);
  });

  it('stops contributions after futureYears', () => {
    const r = accumulateContributions({
      ...base,
      birth: '1988-03',
      today: '2026-01-01',
      paidYears: 10,
      retirementAge: 63,
      futureYears: 5,
    });
    expect(r.futureMonths).toBe(60);
    expect(r.totalMonths).toBe(180);
  });

  it('clamps a custom monthly payment to the regional base bounds', () => {
    const high = accumulateContributions({ ...base, paidYears: 0, monthlyPayment: 999999 });
    expect(high.ratioClamped).toBe(true);
    expect(high.effectiveRatio).toBeCloseTo(3, 6);

    const low = accumulateContributions({ ...base, paidYears: 0, monthlyPayment: 1 });
    expect(low.ratioClamped).toBe(true);
    expect(low.effectiveRatio).toBeCloseTo(0.6, 6);
  });

  it('treats employee pooled money as the employer share, not personal cash', () => {
    const r = accumulateContributions({ ...base, identity: 'employee' });
    expect(r.personalCashTotal).toBeCloseTo(130550.4, 0);
    expect(r.pooledContribTotal).toBeCloseTo(261100.8, 0);
  });

  it('uses a custom monthly payment to drive future contributions', () => {
    const r = accumulateContributions({
      ...base,
      birth: '1986-01',
      today: '2026-01-01',
      retirementAge: 60,
      paidYears: 0,
      futureYears: 10,
      accountBalance: 0,
      monthlyPayment: 1511,
      assumptions: { baseGrowth: 0, accountRate: 0, pensionAdjust: 0 },
    });
    expect(r.averageIndex).toBeCloseTo(1, 5);
    expect(r.accountContribTotal).toBeCloseTo(10 * 12 * 7555 * 0.08, 0);
  });

  it('keeps accruing account interest after contributions stop', () => {
    const r = accumulateContributions({
      ...base,
      birth: '1976-01',
      today: '2026-01-01',
      retirementAge: 60,
      paidYears: 0,
      futureYears: 0,
      accountBalance: 100000,
      assumptions: { baseGrowth: 0, accountRate: 0.03, pensionAdjust: 0 },
    });
    expect(r.futureMonths).toBe(0);
    expect(r.accountAtRetirement).toBeCloseTo(100000 * Math.pow(1.0025, 120), 0);
  });

  it('does not clamp a valid tier in any region', () => {
    for (const region of Object.values(REGIONS)) {
      for (const tier of region.tiers) {
        const r = accumulateContributions({
          ...base,
          region,
          paidYears: 0,
          futureYears: 0,
          monthlyPayment: tier.base * 0.2,
          ratio: tier.ratio,
        });
        expect(r.ratioClamped, `${region.name} ${tier.ratio}`).toBe(false);
      }
    }
  });
});
