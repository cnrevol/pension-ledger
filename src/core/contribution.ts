import { retirementDate } from './retirement';
import type { Assumptions, ContributionResult, Identity, RegionPolicy } from './types';

export interface ContributionInput {
  region: RegionPolicy;
  identity: Identity;
  birth: string;
  today: string;
  paidYears: number;
  pastRatio: number;
  accountBalance: number;
  ratio: number;
  monthlyPayment?: number;
  futureRatio: number;
  futureYears: number;
  retirementAge: number;
  assumptions: Assumptions;
}

function monthsBetween(from: string, to: string): number {
  const [fy, fm] = from.split('-').map(Number);
  const [ty, tm] = to.split('-').map(Number);
  return (ty - fy) * 12 + (tm - fm);
}

export function accumulateContributions(input: ContributionInput): ContributionResult {
  const { region, identity, assumptions } = input;
  const personalRate = identity === 'flexible' ? region.rates.flexibleTotal : region.rates.employeePersonal;
  const pooledRate = identity === 'flexible' ? region.rates.flexibleTotal - region.rates.account : region.rates.employeeEmployer;

  let effectiveRatio = input.ratio;
  let ratioClamped = false;
  if (input.monthlyPayment !== undefined) {
    effectiveRatio = input.monthlyPayment / (region.avgWage * personalRate);
  }
  const minRatio = region.baseMin / region.avgWage;
  const maxRatio = region.baseMax / region.avgWage;
  if (effectiveRatio < minRatio) {
    effectiveRatio = minRatio;
    ratioClamped = true;
  } else if (effectiveRatio > maxRatio) {
    effectiveRatio = maxRatio;
    ratioClamped = true;
  }

  const pastMonths = Math.max(0, Math.round(input.paidYears * 12));
  const monthsToRetirement = Math.max(
    0,
    monthsBetween(input.today, retirementDate(input.birth, input.retirementAge)),
  );
  const futureMonths = Math.max(
    0,
    Math.min(Math.round(input.futureYears * 12), monthsToRetirement),
  );

  const g = assumptions.baseGrowth;
  const r = assumptions.accountRate;

  let accountContribTotal = 0;
  let pooledContribTotal = 0;
  let personalCashTotal = 0;

  for (let k = 0; k < pastMonths; k += 1) {
    const base = (region.avgWage / Math.pow(1 + g, k / 12)) * input.pastRatio;
    accountContribTotal += base * region.rates.account;
    pooledContribTotal += base * pooledRate;
    personalCashTotal += base * personalRate;
  }

  let accountAtRetirement = input.accountBalance;
  for (let m = 0; m < futureMonths; m += 1) {
    const base = region.avgWage * Math.pow(1 + g, m / 12) * input.futureRatio;
    accountAtRetirement *= 1 + r / 12;
    accountAtRetirement += base * region.rates.account;
    accountContribTotal += base * region.rates.account;
    pooledContribTotal += base * pooledRate;
    personalCashTotal += base * personalRate;
  }

  const totalMonths = pastMonths + futureMonths;
  const averageIndex = totalMonths === 0
    ? input.pastRatio
    : (pastMonths * input.pastRatio + futureMonths * input.futureRatio) / totalMonths;

  return {
    effectiveRatio,
    ratioClamped,
    averageIndex,
    futureMonths,
    totalMonths,
    accountAtRetirement,
    accountContribTotal,
    pooledContribTotal,
    personalCashTotal,
    totalContribTotal: accountContribTotal + pooledContribTotal,
  };
}
