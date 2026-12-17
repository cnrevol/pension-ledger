import type { Sex } from './types';

function parseYearMonth(value: string): { year: number; month: number } {
  const match = /^(\d{4})-(\d{2})$/.exec(value);
  if (!match) throw new Error(`Invalid year-month: ${value}`);
  return { year: Number(match[1]), month: Number(match[2]) };
}

function monthIndex(year: number, month: number): number {
  return year * 12 + (month - 1);
}

const COHORTS: Record<Sex, { start: number; baseAge: number; step: number; capMonths: number }> = {
  male: { start: monthIndex(1965, 1), baseAge: 60, step: 4, capMonths: 36 },
  female55: { start: monthIndex(1970, 1), baseAge: 55, step: 4, capMonths: 36 },
  female50: { start: monthIndex(1975, 1), baseAge: 50, step: 2, capMonths: 60 },
};

export function legalRetirementAge(sex: Sex, birth: string): number {
  const { year, month } = parseYearMonth(birth);
  const cohort = COHORTS[sex];
  const offset = monthIndex(year, month) - cohort.start;
  if (offset < 0) return cohort.baseAge;
  const delay = Math.min(cohort.capMonths, Math.ceil((offset + 1) / cohort.step));
  return cohort.baseAge + delay / 12;
}

export function retirementDate(birth: string, age: number): string {
  const { year, month } = parseYearMonth(birth);
  const total = monthIndex(year, month) + Math.round(age * 12);
  const y = Math.floor(total / 12);
  const m = (total % 12) + 1;
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}`;
}

export function minimumContributionYears(retirementYear: number): number {
  if (retirementYear <= 2029) return 15;
  if (retirementYear >= 2039) return 20;
  return 15 + (retirementYear - 2029) * 0.5;
}

export function retirementAgeBounds(
  sex: Sex,
  birth: string,
): { legal: number; min: number; max: number } {
  const legal = legalRetirementAge(sex, birth);
  const original = sex === 'male' ? 60 : sex === 'female55' ? 55 : 50;
  return { legal, min: Math.max(original, legal - 3), max: legal + 3 };
}
