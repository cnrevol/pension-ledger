import { describe, expect, it } from 'vitest';
import { formatAge, formatCurrency, formatWan } from '../format';

describe('format', () => {
  it('formats currency with zh-CN grouping', () => {
    expect(formatCurrency(4280)).toBe('4,280');
  });

  it('formats ten-thousands with one decimal', () => {
    expect(formatWan(964000)).toBe('96.4 万');
    expect(formatWan(10000)).toBe('1.0 万');
  });

  it('formats fractional ages', () => {
    expect(formatAge(60 + 139 / 12)).toBe('71 岁 7 个月');
    expect(formatAge(63)).toBe('63 岁');
  });
});
