import type { RegionPolicy } from '../../core/types';

export interface CustomBases {
  pensionBase: number;
  base60: number;
}

export function buildCustomRegion(bases: CustomBases): RegionPolicy {
  const base60 = Math.max(1000, bases.base60);
  const pensionBase = Math.max(1000, bases.pensionBase);
  const avgWage = base60 / 0.6;
  const tiers = [0.6, 0.7, 0.8, 0.9, 1, 2, 3].map((ratio) => ({
    ratio,
    base: avgWage * ratio,
  }));

  return {
    id: 'custom',
    name: '其他地区（手动输入）',
    dataVersion: '自定义',
    effectiveFrom: '',
    pensionBase,
    avgWage,
    baseMin: base60,
    baseMax: base60 * 5,
    tiers,
    rates: { flexibleTotal: 0.2, account: 0.08, employeePersonal: 0.08, employeeEmployer: 0.16 },
    sources: [],
    notes: '用户手动输入，请以参保地公布为准。',
  };
}
