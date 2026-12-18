import type { CalcInput, RegionPolicy } from '../core/types';
import { getRegion, REGIONS } from '../data/regions';

export function regionMapFor(input: CalcInput): Record<string, RegionPolicy> {
  const region = input.regionId === 'custom'
    ? getRegion('custom', input.customBases ?? { pensionBase: 7000, base60: 4200 })
    : REGIONS[input.regionId];
  return { ...REGIONS, custom: region };
}
