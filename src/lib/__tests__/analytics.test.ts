import { describe, expect, it } from 'vitest';
import { track } from '../analytics';

describe('track', () => {
  it('is a no-op without a provider', () => {
    expect(() => track('share_open', { region: 'ln' })).not.toThrow();
  });
});
