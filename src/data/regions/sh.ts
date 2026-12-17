import type { RegionPolicy } from '../../core/types';

export const sh: RegionPolicy = {
  id: 'sh',
  name: '上海',
  dataVersion: '2026',
  effectiveFrom: '2026-07-01',
  pensionBase: 12577,
  avgWage: 12577,
  baseMin: 7546,
  baseMax: 37731,
  tiers: [
    { ratio: 0.6, base: 7546 },
    { ratio: 0.8, base: 10062 },
    { ratio: 1, base: 12577 },
    { ratio: 2, base: 25154 },
    { ratio: 3, base: 37731 },
  ],
  rates: { flexibleTotal: 0.2, account: 0.08, employeePersonal: 0.08, employeeEmployer: 0.16 },
  sources: ['上海人社局2026年7月起缴费基数公告'],
  notes: '上海档位只有60/80/100/200/300，没有70/90。',
};
