import { describe, expect, it } from 'vitest';
import { decodeState, encodeState } from '../urlState';

const input = {
  regionId: 'ln' as const,
  identity: 'flexible' as const,
  sex: 'male' as const,
  birth: '1988-03',
  paidYears: 12,
  pastRatio: 0.6,
  accountBalance: 85000,
  ratio: 0.6,
  futureRatio: 0.8,
  futureYears: 25,
  lifeExpectancy: 85,
  assumptions: { baseGrowth: 0.03, accountRate: 0.03, pensionAdjust: 0.02 },
  today: '2026-12-17',
};

describe('url state', () => {
  it('round-trips all calculator fields', () => {
    expect(decodeState(encodeState(input))).toEqual(expect.objectContaining({
      regionId: 'ln',
      birth: '1988-03',
      paidYears: 12,
      accountBalance: 85000,
      ratio: 0.6,
      futureRatio: 0.8,
      futureYears: 25,
      lifeExpectancy: 85,
    }));
  });

  it('encodes a custom region', () => {
    const encoded = encodeState({
      ...input,
      regionId: 'custom',
      customBases: { pensionBase: 7000, base60: 4200 },
    });
    expect(decodeState(encoded)?.customBases).toEqual({ pensionBase: 7000, base60: 4200 });
  });

  it('returns null for malformed or unknown input', () => {
    expect(decodeState('?r=xx&b=bad&y=abc')).toBeNull();
    expect(decodeState('')).toBeNull();
  });

  it('rejects an impossible birth month', () => {
    expect(decodeState(
      '?r=ln&i=f&s=m&b=1988-13&y=12&pr=0.6&a=85000&t=0.6&fr=0.6&fy=25&l=85&g=3&rr=3&pa=2',
    )).toBeNull();
  });

  it('uses the documented short sex codes', () => {
    expect(encodeState(input)).toContain('s=m');
    expect(decodeState(
      '?r=ln&i=f&s=m&b=1988-03&y=12&pr=0.6&a=85000&t=0.6&fr=0.6&fy=25&l=85&g=3&rr=3&pa=2',
    )?.sex).toBe('male');
  });
});
