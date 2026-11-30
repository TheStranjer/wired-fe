/** Tests the devices window's transition: one window per account, titled `devices`. */
import { describe, expect, it } from 'vitest';

import { devicesWindowOpen } from './devicesWindow';
import { isPlaceableKind, resolvePlacement } from './placement';

describe(devicesWindowOpen, () => {
  it('opens a devices window whose target is the account key', () => {
    expect(devicesWindowOpen('acct')).toStrictEqual({
      type: 'open',
      ref: { kind: 'devices', accountKey: 'acct', target: 'acct' },
      title: 'devices',
    });
  });

  it('is a placeable kind that follows the default placement', () => {
    expect(isPlaceableKind('devices')).toBe(true);
    expect(resolvePlacement({ openIn: 'split', openInByKind: {} }, 'devices', null)).toBe('split');
  });
});
