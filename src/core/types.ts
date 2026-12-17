export type Identity = 'flexible' | 'employee';
export type Sex = 'male' | 'female55' | 'female50';
export type RegionId = 'ln' | 'sh' | 'zj' | 'custom';
export type WarningCode = 'below-min-years' | 'ratio-clamped' | 'life-before-retirement';

export interface Assumptions {
  baseGrowth: number;
  accountRate: number;
  pensionAdjust: number;
}

export interface CalcInput {
  regionId: RegionId;
  customBases?: { pensionBase: number; base60: number };
  identity: Identity;
  sex: Sex;
  birth: string;
  paidYears: number;
  pastRatio: number;
  accountBalance: number;
  ratio: number;
  monthlyPayment?: number;
  futureRatio: number;
  futureYears: number;
  retirementAgeOverride?: number;
  lifeExpectancy: number;
  assumptions: Assumptions;
  today: string;
}

export interface RegionPolicy {
  id: RegionId;
  name: string;
  dataVersion: string;
  effectiveFrom: string;
  pensionBase: number;
  avgWage: number;
  baseMin: number;
  baseMax: number;
  tiers: Array<{ ratio: number; base: number }>;
  rates: {
    flexibleTotal: number;
    account: number;
    employeePersonal: number;
    employeeEmployer: number;
  };
  sources: string[];
  notes?: string;
}

export interface ContributionResult {
  effectiveRatio: number;
  ratioClamped: boolean;
  averageIndex: number;
  futureMonths: number;
  totalMonths: number;
  accountAtRetirement: number;
  accountContribTotal: number;
  pooledContribTotal: number;
  personalCashTotal: number;
  pastPersonalCash: number;
  futurePersonalCash: number;
  totalContribTotal: number;
}

export interface PensionResult {
  basicMonthly: number;
  accountMonthly: number;
  totalMonthly: number;
  cumulativeToLife: number;
  monthlyAtLife: number;
  valuePerExtraYear: number;
  accountExhaustAge: number;
  pooledBreakEvenAge: number | null;
  totalBreakEvenAge: number | null;
  inheritanceAtLife: number;
  series: Array<{ age: number; cumulative: number }>;
}

export interface CalcResult {
  region: { id: RegionId; name: string; dataVersion: string };
  identity: Identity;
  currentAge: number;
  lifeExpectancy: number;
  retirement: { age: number; date: string; legalAge: number; overridden: boolean };
  monthly: { basic: number; account: number; total: number };
  contributions: {
    account: number;
    pooled: number;
    total: number;
    personalCash: number;
    pastPersonalCash: number;
    futurePersonalCash: number;
    accountAtRetirement: number;
  };
  accountBalance: number;
  formula: {
    pensionBaseAtRetirement: number;
    averageIndex: number;
    contributionYears: number;
    pastYears: number;
    futureYears: number;
    plannedFutureYears: number;
    pastRatio: number;
    futureRatio: number;
    accountAtRetirement: number;
    annuityMonths: number;
    basic: number;
    account: number;
    total: number;
  };
  cumulative: { toLife: number; monthlyAtLife: number; valuePerExtraYear: number };
  breakEven: { accountExhaustAge: number; pooledAge: number | null; totalAge: number | null };
  inheritance: { atLife: number; note: string };
  qualification: {
    minimumYears: number;
    meets: boolean;
    earliestQualifying?: { age: number; date: string; monthly: number; totalContrib: number };
    impossible?: boolean;
  };
  fundedYears: { past: number; future: number; total: number };
  warnings: WarningCode[];
  meta: { assumptions: Assumptions; computedAt: string };
  series: Array<{ age: number; cumulative: number }>;
}
