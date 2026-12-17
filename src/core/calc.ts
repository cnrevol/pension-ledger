import { getAnnuityMonths } from './annuity';
import { accumulateContributions } from './contribution';
import { computePension } from './pension';
import {
  legalRetirementAge,
  minimumContributionYears,
  retirementAgeBounds,
  retirementDate,
} from './retirement';
import type { CalcInput, CalcResult, RegionPolicy, WarningCode } from './types';

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function monthsBetween(from: string, to: string): number {
  const [fy, fm] = from.split('-').map(Number);
  const [ty, tm] = to.split('-').map(Number);
  return (ty - fy) * 12 + (tm - fm);
}

function yearOf(date: string): number {
  return Number(date.slice(0, 4));
}

function findEarliestQualifying(
  input: CalcInput,
  region: RegionPolicy,
  legalAge: number,
): CalcResult['qualification']['earliestQualifying'] | null {
  const ageToday = Math.max(0, monthsBetween(input.birth, input.today) / 12);
  const startAge = Math.max(legalAge, ageToday);
  if (startAge > 70) return null;

  const steps = Math.round((70 - startAge) * 12);
  for (let i = 0; i <= steps; i += 1) {
    const age = startAge + i / 12;
    const date = retirementDate(input.birth, age);
    const futureYears = Math.max(0, monthsBetween(input.today, date)) / 12;
    const funded = input.paidYears + futureYears;
    const minimumYears = minimumContributionYears(yearOf(date));
    if (funded < minimumYears) continue;

    const contributions = accumulateContributions({
      region,
      identity: input.identity,
      birth: input.birth,
      today: input.today,
      paidYears: input.paidYears,
      pastRatio: input.pastRatio,
      accountBalance: input.accountBalance,
      ratio: input.ratio,
      monthlyPayment: input.monthlyPayment,
      futureRatio: input.futureRatio,
      futureYears,
      retirementAge: age,
      assumptions: input.assumptions,
    });
    const pensionBaseAtRetirement = region.pensionBase
      * Math.pow(1 + input.assumptions.baseGrowth, futureYears);
    const pension = computePension({
      contributions,
      retirementAge: age,
      lifeExpectancy: input.lifeExpectancy,
      assumptions: input.assumptions,
      pensionBaseAtRetirement,
      identity: input.identity,
    });

    return {
      age,
      date,
      monthly: pension.totalMonthly,
      totalContrib: contributions.totalContribTotal,
    };
  }

  return null;
}

export function calculate(input: CalcInput, regions: Record<string, RegionPolicy>): CalcResult {
  const region = regions[input.regionId];
  if (!region) throw new Error(`Unknown region: ${input.regionId}`);

  const bounds = retirementAgeBounds(input.sex, input.birth);
  const legalAge = legalRetirementAge(input.sex, input.birth);
  const requested = input.retirementAgeOverride ?? legalAge;
  const retirementAge = clamp(requested, bounds.min, bounds.max);
  const overridden = input.retirementAgeOverride !== undefined
    && Math.abs(input.retirementAgeOverride - legalAge) > 1e-9;
  const date = retirementDate(input.birth, retirementAge);
  const currentAge = Math.max(0, monthsBetween(input.birth, input.today) / 12);
  const yearsToRetirement = Math.max(0, monthsBetween(input.today, date) / 12);
  const pensionBaseAtRetirement = region.pensionBase
    * Math.pow(1 + input.assumptions.baseGrowth, yearsToRetirement);

  const contributions = accumulateContributions({
    region,
    identity: input.identity,
    birth: input.birth,
    today: input.today,
    paidYears: input.paidYears,
    pastRatio: input.pastRatio,
    accountBalance: input.accountBalance,
    ratio: input.ratio,
    monthlyPayment: input.monthlyPayment,
    futureRatio: input.futureRatio,
    futureYears: input.futureYears,
    retirementAge,
    assumptions: input.assumptions,
  });

  const pension = computePension({
    contributions,
    retirementAge,
    lifeExpectancy: input.lifeExpectancy,
    assumptions: input.assumptions,
    pensionBaseAtRetirement,
    identity: input.identity,
  });

  const minimumYears = minimumContributionYears(yearOf(date));
  const fundedYears = {
    past: input.paidYears,
    future: contributions.futureMonths / 12,
    total: contributions.totalMonths / 12,
  };
  const meets = fundedYears.total >= minimumYears;

  const warnings: WarningCode[] = [];
  if (!meets) warnings.push('below-min-years');
  if (contributions.ratioClamped) warnings.push('ratio-clamped');
  if (input.lifeExpectancy <= retirementAge) warnings.push('life-before-retirement');

  let qualification: CalcResult['qualification'] = { minimumYears, meets };
  if (!meets) {
    const earliest = findEarliestQualifying(input, region, legalAge);
    qualification = earliest
      ? { ...qualification, earliestQualifying: earliest }
      : { ...qualification, impossible: true };
  }

  return {
    region: { id: region.id, name: region.name, dataVersion: region.dataVersion },
    identity: input.identity,
    currentAge,
    lifeExpectancy: input.lifeExpectancy,
    retirement: { age: retirementAge, date, legalAge, overridden },
    monthly: {
      basic: pension.basicMonthly,
      account: pension.accountMonthly,
      total: pension.totalMonthly,
    },
    contributions: {
      account: contributions.accountContribTotal,
      pooled: contributions.pooledContribTotal,
      total: contributions.totalContribTotal,
      personalCash: contributions.personalCashTotal,
      pastPersonalCash: contributions.pastPersonalCash,
      futurePersonalCash: contributions.futurePersonalCash,
      accountAtRetirement: contributions.accountAtRetirement,
    },
    accountBalance: input.accountBalance,
    formula: {
      pensionBaseAtRetirement,
      averageIndex: contributions.averageIndex,
      contributionYears: fundedYears.total,
      pastYears: fundedYears.past,
      futureYears: fundedYears.future,
      plannedFutureYears: input.futureYears,
      pastRatio: input.pastRatio,
      futureRatio: input.futureRatio,
      accountAtRetirement: contributions.accountAtRetirement,
      annuityMonths: getAnnuityMonths(retirementAge),
      basic: pension.basicMonthly,
      account: pension.accountMonthly,
      total: pension.totalMonthly,
    },
    cumulative: {
      toLife: pension.cumulativeToLife,
      monthlyAtLife: pension.monthlyAtLife,
      valuePerExtraYear: pension.valuePerExtraYear,
    },
    breakEven: {
      accountExhaustAge: pension.accountExhaustAge,
      pooledAge: pension.pooledBreakEvenAge,
      totalAge: pension.totalBreakEvenAge,
    },
    inheritance: {
      atLife: pension.inheritanceAtLife,
      note: '个人账户余额可由法定继承人继承；统筹部分不可继承。',
    },
    qualification,
    fundedYears,
    warnings,
    meta: { assumptions: input.assumptions, computedAt: input.today },
    series: pension.series,
  };
}
