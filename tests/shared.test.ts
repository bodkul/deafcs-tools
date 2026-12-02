import { describe, expect, it } from 'vitest';
import { clamp, DEFAULTS, LIMITS } from '@/utils/settings';
import { isNewer } from '@/utils/shared';

describe('isNewer', () => {
  it('compares dotted versions as numbers', () => {
    expect(isNewer('0.10.0', '0.9.1')).toBe(true);
    expect(isNewer('1.5.0', '1.5.0')).toBe(false);
    expect(isNewer('1.4.9', '1.5.0')).toBe(false);
    expect(isNewer('1.5.1', '1.5')).toBe(true);
    expect(isNewer('1.5', '1.5.0')).toBe(false);
  });

  it('is false for malformed or missing input', () => {
    expect(isNewer('', '1.0.0')).toBe(false);
    expect(isNewer(undefined, '1.0.0')).toBe(false);
    expect(isNewer('abc', '1.0.0')).toBe(false);
  });
});

describe('clamp', () => {
  const [min, max] = LIMITS.autoReadyDelaySec;

  it('rounds and keeps values in range', () => {
    expect(clamp('autoReadyDelaySec', 3.4)).toBe(3);
    expect(clamp('autoReadyDelaySec', '7')).toBe(7);
    expect(clamp('autoReadyDelaySec', -5)).toBe(min);
    expect(clamp('autoReadyDelaySec', 99)).toBe(max);
  });

  it('falls back to the default for non-numbers', () => {
    for (const value of ['', null, undefined, 'x', NaN, Infinity]) {
      expect(clamp('autoReadyDelaySec', value)).toBe(DEFAULTS.autoReadyDelaySec);
    }
  });
});
