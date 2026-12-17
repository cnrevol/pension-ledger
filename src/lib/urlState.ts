import type { CalcInput, Identity, RegionId, Sex } from '../core/types';

const REGION_IDS: RegionId[] = ['ln', 'sh', 'zj', 'custom'];

function isFiniteIn(value: number | null, min: number, max: number): value is number {
  return value !== null && Number.isFinite(value) && value >= min && value <= max;
}

function decodeSex(raw: string | null): Sex | null {
  if (raw === 'm' || raw === 'male') return 'male';
  if (raw === 'f55' || raw === 'female55') return 'female55';
  if (raw === 'f50' || raw === 'female50') return 'female50';
  return null;
}

export function encodeState(input: CalcInput): string {
  const params = new URLSearchParams();
  params.set('r', input.regionId);
  params.set('i', input.identity === 'flexible' ? 'f' : 'e');
  params.set('s', input.sex === 'male' ? 'm' : input.sex === 'female55' ? 'f55' : 'f50');
  params.set('b', input.birth);
  params.set('y', String(input.paidYears));
  params.set('pr', String(input.pastRatio));
  params.set('a', String(Math.round(input.accountBalance)));
  params.set('t', String(input.ratio));
  if (input.monthlyPayment !== undefined) params.set('mp', String(Math.round(input.monthlyPayment)));
  params.set('fr', String(input.futureRatio));
  params.set('fy', String(input.futureYears));
  params.set('l', String(input.lifeExpectancy));
  params.set('g', String(input.assumptions.baseGrowth * 100));
  params.set('rr', String(input.assumptions.accountRate * 100));
  params.set('pa', String(input.assumptions.pensionAdjust * 100));
  if (input.retirementAgeOverride !== undefined) {
    params.set('ra', String(input.retirementAgeOverride));
  }
  if (input.regionId === 'custom' && input.customBases) {
    params.set('cp', String(input.customBases.pensionBase));
    params.set('cb', String(input.customBases.base60));
  }
  return `?${params.toString()}`;
}

export function decodeState(search: string): Partial<CalcInput> | null {
  if (!search) return null;
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);

  const regionId = params.get('r') as RegionId | null;
  if (!regionId || !REGION_IDS.includes(regionId)) return null;

  const identityParam = params.get('i');
  const identity: Identity | null = identityParam === 'f' ? 'flexible' : identityParam === 'e' ? 'employee' : null;
  const sex = decodeSex(params.get('s'));
  const birth = params.get('b');
  if (!identity || !sex || !birth || !/^\d{4}-(0[1-9]|1[0-2])$/.test(birth)) return null;

  const paidYears = Number(params.get('y'));
  const pastRatio = Number(params.get('pr'));
  const accountBalance = Number(params.get('a'));
  const ratio = Number(params.get('t'));
  const futureRatio = Number(params.get('fr'));
  const futureYears = Number(params.get('fy'));
  const lifeExpectancy = Number(params.get('l'));
  const baseGrowth = Number(params.get('g'));
  const accountRate = Number(params.get('rr'));
  const pensionAdjust = Number(params.get('pa'));

  if (!isFiniteIn(paidYears, 0, 50)) return null;
  if (!isFiniteIn(pastRatio, 0.3, 3.1)) return null;
  if (!isFiniteIn(accountBalance, 0, 10_000_000)) return null;
  if (!isFiniteIn(ratio, 0.3, 3.1)) return null;
  if (!isFiniteIn(futureRatio, 0.3, 3.1)) return null;
  if (!isFiniteIn(futureYears, 0, 50)) return null;
  if (!isFiniteIn(lifeExpectancy, 40, 110)) return null;
  if (!isFiniteIn(baseGrowth, 0, 10)) return null;
  if (!isFiniteIn(accountRate, 0, 10)) return null;
  if (!isFiniteIn(pensionAdjust, 0, 10)) return null;

  const monthlyPaymentRaw = params.get('mp');
  const monthlyPayment = monthlyPaymentRaw === null ? undefined : Number(monthlyPaymentRaw);
  if (monthlyPayment !== undefined && !isFiniteIn(monthlyPayment, 0, 100_000)) return null;

  const retirementAgeRaw = params.get('ra');
  const retirementAgeOverride = retirementAgeRaw === null ? undefined : Number(retirementAgeRaw);
  if (retirementAgeOverride !== undefined && !isFiniteIn(retirementAgeOverride, 40, 75)) return null;

  let customBases: CalcInput['customBases'];
  if (regionId === 'custom') {
    const pensionBase = Number(params.get('cp'));
    const base60 = Number(params.get('cb'));
    if (!isFiniteIn(pensionBase, 1000, 50_000)) return null;
    if (!isFiniteIn(base60, 500, 30_000)) return null;
    customBases = { pensionBase, base60 };
  }

  return {
    regionId,
    identity,
    sex,
    birth,
    paidYears,
    pastRatio,
    accountBalance,
    ratio,
    monthlyPayment,
    futureRatio,
    futureYears,
    retirementAgeOverride,
    lifeExpectancy,
    assumptions: {
      baseGrowth: baseGrowth / 100,
      accountRate: accountRate / 100,
      pensionAdjust: pensionAdjust / 100,
    },
    customBases,
  };
}
