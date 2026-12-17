import type { RegionPolicy } from '../../core/types';

export const ln: RegionPolicy = {
  id: 'ln',
  name: '辽宁',
  dataVersion: '2026',
  effectiveFrom: '2026-01-01',
  pensionBase: 7555,
  avgWage: 7555,
  baseMin: 4533,
  baseMax: 22665,
  tiers: [
    { ratio: 0.6, base: 4533 },
    { ratio: 0.7, base: 5289 },
    { ratio: 0.8, base: 6044 },
    { ratio: 0.9, base: 6800 },
    { ratio: 1, base: 7555 },
    { ratio: 2, base: 15110 },
    { ratio: 3, base: 22665 },
  ],
  rates: { flexibleTotal: 0.2, account: 0.08, employeePersonal: 0.08, employeeEmployer: 0.16 },
  sources: ['辽宁省2026年个人参保人员缴费标准（rst.ln.gov.cn）'],
  notes: '计发基数暂按100%缴费基数替代，上线前需核对当地人社局公布值。',
};
