import type { RegionPolicy } from '../../core/types';
import { ln } from './ln';
import { sh } from './sh';
import { zj } from './zj';

export const REGIONS: Record<'ln' | 'sh' | 'zj', RegionPolicy> = { ln, sh, zj };
