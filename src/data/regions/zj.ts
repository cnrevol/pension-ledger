import type { RegionPolicy } from '../../core/types';

export const zj: RegionPolicy = {
  id: 'zj',
  name: '浙江',
  dataVersion: '2026',
  effectiveFrom: '2026-01-01',
  pensionBase: 8537,
  avgWage: 8537,
  baseMin: 5122,
  baseMax: 25611,
  tiers: [
    { ratio: 0.6, base: 5122 },
    { ratio: 0.8, base: 6829 },
    { ratio: 1, base: 8537 },
    { ratio: 2, base: 17074 },
    { ratio: 3, base: 25611 },
  ],
  rates: { flexibleTotal: 0.2, account: 0.08, employeePersonal: 0.08, employeeEmployer: 0.16 },
  sources: ['浙江省2026年公布的2025年度加权平均工资（102446元/年）'],
  notes: '推算值，按20%估算；实际以参保地最终执行的缴费基数为准。',
};
