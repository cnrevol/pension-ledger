import { describe, expect, it } from 'vitest';
import { decodeStoredInput } from '../persist';
import { DEFAULT_INPUT } from '../defaults';

describe('decodeStoredInput', () => {
  it('round-trips a valid stored input', () => {
    expect(decodeStoredInput(JSON.stringify(DEFAULT_INPUT))).toEqual(
      expect.objectContaining({ regionId: 'ln', birth: '1988-03' }),
    );
  });

  it('returns null for corrupt JSON or unknown regions', () => {
    expect(decodeStoredInput('not json')).toBeNull();
    expect(decodeStoredInput('{"regionId":"gd"}')).toBeNull();
  });
});
