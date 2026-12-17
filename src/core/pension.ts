import { getAnnuityMonths } from './annuity';
import type { Assumptions, ContributionResult, Identity, PensionResult } from './types';

export interface PensionInput {
  contributions: ContributionResult;
  retirementAge: number;
  lifeExpectancy: number;
  assumptions: Assumptions;
  pensionBaseAtRetirement: number;
  identity: Identity;
}

function monthlyAt(month: number, monthly: number, adjust: number): number {
  return monthly * Math.pow(1 + adjust, Math.floor(month / 12));
}

function breakEvenAge(
  target: number,
  monthly: number,
  retirementAge: number,
  adjust: number,
): number | null {
  if (!Number.isFinite(target) || target <= 0) return null;
  if (!Number.isFinite(monthly) || monthly <= 0) return null;
  let cumulative = 0;
  for (let m = 0; m < 100 * 12; m += 1) {
    const payment = monthlyAt(m, monthly, adjust);
    if (cumulative + payment >= target) {
      const fraction = (target - cumulative) / payment;
      return retirementAge + (m + fraction) / 12;
    }
    cumulative += payment;
  }
  return null;
}

export function computePension(input: PensionInput): PensionResult {
  const { contributions, retirementAge, lifeExpectancy, assumptions, pensionBaseAtRetirement, identity } = input;
  const years = contributions.totalMonths / 12;

  const basicMonthly = pensionBaseAtRetirement * (1 + contributions.averageIndex) / 2 * years * 0.01;
  const accountMonthly = contributions.accountAtRetirement / getAnnuityMonths(retirementAge);
  const totalMonthly = basicMonthly + accountMonthly;

  const monthsToLife = Math.max(0, Math.round((lifeExpectancy - retirementAge) * 12));
  let cumulativeToLife = 0;
  for (let m = 0; m < monthsToLife; m += 1) {
    cumulativeToLife += monthlyAt(m, totalMonthly, assumptions.pensionAdjust);
  }

  const monthlyAtLife = monthsToLife === 0
    ? 0
    : monthlyAt(monthsToLife, totalMonthly, assumptions.pensionAdjust);

  const accountExhaustAge = retirementAge + getAnnuityMonths(retirementAge) / 12;
  const monthsPaid = Math.min(monthsToLife, getAnnuityMonths(retirementAge));
  const inheritanceAtLife = Math.max(0, contributions.accountAtRetirement - monthsPaid * accountMonthly);

  const startAge = Math.floor(retirementAge);
  const series: Array<{ age: number; cumulative: number }> = [];
  let cumulative = 0;
  let m = 0;
  for (let age = startAge; age <= 100; age += 1) {
    const targetMonths = Math.max(0, Math.round((age - retirementAge) * 12));
    while (m < targetMonths) {
      cumulative += monthlyAt(m, totalMonthly, assumptions.pensionAdjust);
      m += 1;
    }
    series.push({ age, cumulative });
  }

  return {
    basicMonthly,
    accountMonthly,
    totalMonthly,
    cumulativeToLife,
    monthlyAtLife,
    valuePerExtraYear: monthlyAtLife * 12,
    accountExhaustAge,
    pooledBreakEvenAge: identity === 'flexible'
      ? breakEvenAge(contributions.pooledContribTotal, basicMonthly, retirementAge, assumptions.pensionAdjust)
      : null,
    totalBreakEvenAge: identity === 'flexible'
      ? breakEvenAge(contributions.totalContribTotal, totalMonthly, retirementAge, assumptions.pensionAdjust)
      : null,
    inheritanceAtLife,
    series,
  };
}
