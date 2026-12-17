import type { RegionId, RegionPolicy } from '../../core/types';
import { buildCustomRegion, type CustomBases } from './custom';
import { ln } from './ln';
import { sh } from './sh';
import { zj } from './zj';

export const REGIONS: Record<'ln' | 'sh' | 'zj', RegionPolicy> = { ln, sh, zj };

export function getRegion(id: RegionId, customBases?: CustomBases): RegionPolicy {
  if (id === 'custom') {
    if (!customBases) throw new Error('customBases required for custom region');
    return buildCustomRegion(customBases);
  }
  const region = REGIONS[id];
  if (!region) throw new Error(`Unknown region: ${id}`);
  return region;
}
