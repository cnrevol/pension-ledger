import type { CalcInput } from '../core/types';

export const DEFAULT_INPUT: CalcInput = {
  regionId: 'ln',
  identity: 'flexible',
  sex: 'male',
  birth: '1988-03',
  paidYears: 12,
  pastRatio: 0.6,
  accountBalance: 85000,
  ratio: 0.6,
  futureRatio: 0.6,
  futureYears: 25,
  lifeExpectancy: 80,
  assumptions: { baseGrowth: 0.03, accountRate: 0.03, pensionAdjust: 0.02 },
  today: new Date().toISOString().slice(0, 10),
};
