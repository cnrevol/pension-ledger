import { describe, expect, it } from 'vitest';
import { buildChartBox, buildChartData, buildChartPoints, buildMarkers } from '../PayoutChart';
import { calculate } from '../../core/calc';
import { REGIONS } from '../../data/regions';
import { DEFAULT_INPUT } from '../../lib/defaults';

const box = { width: 600, height: 240, minAge: 55, maxAge: 100, maxY: 1200000 };

describe('chart geometry', () => {
  it('maps ages and amounts into the box', () => {
    const points = buildChartPoints([
      { age: 60, cumulative: 0 },
      { age: 100, cumulative: 1200000 },
    ], box);
    expect(points[0].x).toBeCloseTo(600 * (5 / 45), 0);
    expect(points[0].y).toBe(240);
    expect(points[1].x).toBeCloseTo(600, 0);
    expect(points[1].y).toBeCloseTo(0, 0);
  });

  it('marks account exhaustion and recovery ages', () => {
    const result = calculate({
      ...DEFAULT_INPUT,
      birth: '1966-01',
      paidYears: 30,
      accountBalance: 130550.4,
      futureYears: 0,
      assumptions: { baseGrowth: 0, accountRate: 0, pensionAdjust: 0 },
      today: '2026-01-01',
    }, REGIONS);
    const labels = buildMarkers(result, box).map((m) => m.label);
    expect(labels).toContain('账户领完');
    expect(labels).toContain('统筹回收');
  });

  it('merges the baseline domain and includes its payout', () => {
    const current = calculate({ ...DEFAULT_INPUT, lifeExpectancy: 80 }, REGIONS);
    const baseline = calculate({ ...DEFAULT_INPUT, lifeExpectancy: 90 }, REGIONS);
    const data = buildChartData(current, baseline);
    expect(data.baselinePayout?.length).toBeGreaterThan(0);
    expect(data.endAge).toBeGreaterThanOrEqual(90);
  });

  it('keeps early retirement ages (female50) on the chart', () => {
    const result = calculate({
      ...DEFAULT_INPUT,
      sex: 'female50',
      birth: '1975-01',
      today: '2026-01-01',
    }, REGIONS);
    const dynamicBox = buildChartBox(result);
    expect(dynamicBox.minAge).toBeLessThanOrEqual(50);
    const points = buildChartPoints(result.series, dynamicBox);
    expect(points.every((p) => p.x >= 0)).toBe(true);
  });
});
