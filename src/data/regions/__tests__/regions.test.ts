import { describe, expect, it } from 'vitest';
import { REGIONS, getRegion } from '../index';

describe('region data', () => {
  it.each(Object.values(REGIONS))('$name tiers match the average wage', (region) => {
    expect(region.rates.account).toBe(0.08);
    expect(region.rates.flexibleTotal).toBe(0.2);
    expect(region.sources.length).toBeGreaterThan(0);
    for (const tier of region.tiers) {
      expect(tier.base).toBeCloseTo(region.avgWage * tier.ratio, -1);
      expect(tier.base).toBeGreaterThanOrEqual(region.baseMin - 1);
      expect(tier.base).toBeLessThanOrEqual(region.baseMax + 1);
    }
  });

  it('does not invent 70% or 90% tiers for Shanghai', () => {
    const ratios = REGIONS.sh.tiers.map((t) => t.ratio);
    expect(ratios).not.toContain(0.7);
    expect(ratios).not.toContain(0.9);
  });

  it('builds a custom region from a pension base and a 60% base', () => {
    const custom = getRegion('custom', { pensionBase: 7000, base60: 4200 });
    expect(custom.avgWage).toBeCloseTo(7000, 6);
    expect(custom.tiers.find((t) => t.ratio === 1)?.base).toBeCloseTo(7000, 0);
    expect(custom.tiers.find((t) => t.ratio === 3)?.base).toBeCloseTo(21000, 0);
    expect(custom.name).toContain('手动');
  });

  it('throws when custom bases are missing', () => {
    expect(() => getRegion('custom')).toThrow();
  });
});
