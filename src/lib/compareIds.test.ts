import { describe, expect, it } from 'vitest';

import { compareIds } from './compareIds';

describe(compareIds, () => {
  it('takes the longer numeric id as the newer one', () => {
    expect(compareIds('1000', '999')).toBeGreaterThan(0);
    expect(compareIds('999', '1000')).toBeLessThan(0);
  });

  it('compares ids of one length as text', () => {
    expect(compareIds('109321', '109320')).toBeGreaterThan(0);
    expect(compareIds('109320', '109321')).toBeLessThan(0);
    expect(compareIds('109320', '109320')).toBe(0);
  });

  it('orders FlakeIds, digits before capitals before small letters', () => {
    expect(compareIds('9vBunnyAcc00000000000002', '9vBunnyAcc00000000000001')).toBeGreaterThan(0);
    expect(compareIds('AhZconv0000000000A', 'AhZconv00000000009')).toBeGreaterThan(0);
    expect(compareIds('AhZconv0000000000A', 'AhZconv0000000000a')).toBeLessThan(0);
  });
});
