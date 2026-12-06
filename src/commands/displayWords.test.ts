/** Tests for the words `/display` reads (decision 15): its keys and the values each takes. */
import { describe, expect, it } from 'vitest';

import { isDensity, isDisplayKey, valuesOf } from './displayWords';

describe(isDisplayKey, () => {
  it('knows the three keys and nothing else', () => {
    expect(isDisplayKey('density')).toBe(true);
    expect(isDisplayKey('images')).toBe(true);
    expect(isDisplayKey('theme')).toBe(false);
  });
});

describe(isDensity, () => {
  it('knows the two densities and nothing else', () => {
    expect(isDensity('cards')).toBe(true);
    expect(isDensity('lines')).toBe(true);
    expect(isDensity('on')).toBe(false);
  });
});

describe(valuesOf, () => {
  it('gives the densities for density and the switch words for the rest', () => {
    expect(valuesOf('density')).toStrictEqual(['cards', 'lines']);
    expect(valuesOf('avatars')).toStrictEqual(['on', 'true', 'yes', 'off', 'false', 'no']);
  });
});
