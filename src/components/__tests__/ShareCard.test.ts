import { describe, expect, it } from 'vitest';
import { buildCardModel } from '../ShareCard';
import { calculate } from '../../core/calc';
import { REGIONS } from '../../data/regions';
import { DEFAULT_INPUT } from '../../lib/defaults';

describe('buildCardModel', () => {
  it('puts the headline numbers on a 1080x1440 card', () => {
    const result = calculate({
      ...DEFAULT_INPUT,
      birth: '1966-01',
      paidYears: 30,
      accountBalance: 130550.4,
      futureYears: 0,
      assumptions: { baseGrowth: 0, accountRate: 0, pensionAdjust: 0 },
      today: '2026-01-01',
    }, REGIONS);
    const model = buildCardModel(result, 'https://example.com');
    expect(model.width).toBe(1080);
    expect(model.height).toBe(1440);
    expect(model.headline).toContain('2,752');
    expect(model.scenario.map((s) => s.label)).toEqual(['参保地', '身份', '退休', '缴费年限']);
    expect(model.rows.map((r) => r.label)).toEqual([
      '累计领取（到 80 岁）',
      '全部缴费回收',
      '账户领完',
      '多活一年',
    ]);
    expect(model.chart.payout.length).toBeGreaterThan(0);
    expect(model.disclaimer).toContain('仅供参考');
  });
});
