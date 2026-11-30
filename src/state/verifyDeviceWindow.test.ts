/**
 * Tests for the verify-this-device window (WFE-396): its ref and title, that it
 * opens as a float unless the reader says otherwise, that the kind can be
 * placed, and that the desk never saves it.
 */
import { describe, expect, it } from 'vitest';

import { initialAppState } from './appState';
import { toSnapshot } from './deskSnapshot';
import { isPlaceableKind, resolvePlacement } from './placement';
import { appReducer } from './reducer';
import { DEFAULT_SETTINGS } from './settings';
import { verifyDeviceWindowOpen } from './verifyDeviceWindow';

const ACCOUNT = 'https://wired.example#1';

describe(verifyDeviceWindowOpen, () => {
  it('targets the account and is titled verify this device', () => {
    expect(verifyDeviceWindowOpen(ACCOUNT)).toStrictEqual({
      type: 'open',
      ref: { kind: 'verifyDevice', accountKey: ACCOUNT, target: null },
      title: 'verify this device',
    });
  });
});

describe('placing a verify-this-device window', () => {
  it('floats with no settings, whatever openIn says', () => {
    const settings = { ...DEFAULT_SETTINGS, openIn: 'here' } as const;

    expect(resolvePlacement(settings, 'verifyDevice', null)).toBe('float');
  });

  it('is a kind the reader can place', () => {
    expect(isPlaceableKind('verifyDevice')).toBe(true);
  });
});

describe('the desk with a verify-this-device window', () => {
  it('does not save the window or its float', () => {
    const state = appReducer(initialAppState(), {
      type: 'openPlaced',
      action: verifyDeviceWindowOpen(ACCOUNT),
      placement: 'float',
    });

    const snapshot = toSnapshot(state, 1000);

    expect(snapshot.windows.map((win) => win.ref.kind)).toStrictEqual([]);
    expect(snapshot.layout.desktops.flatMap((desktop) => desktop.floats)).toStrictEqual([]);
  });
});
