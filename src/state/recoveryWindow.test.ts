/**
 * Tests for the recovery window (WFE-392): its ref and title, that it opens as
 * a float unless the reader says otherwise, that the kind can be placed, and
 * that the desk never saves it, because the key it shows once lives in memory.
 */
import { describe, expect, it } from 'vitest';

import { initialAppState } from './appState';
import { toSnapshot } from './deskSnapshot';
import { isPlaceableKind, resolvePlacement } from './placement';
import { recoveryWindowOpen } from './recoveryWindow';
import { appReducer } from './reducer';
import { DEFAULT_SETTINGS } from './settings';

const ACCOUNT = 'https://wired.example#1';

describe(recoveryWindowOpen, () => {
  it('targets the account and is titled recovery', () => {
    expect(recoveryWindowOpen(ACCOUNT)).toStrictEqual({
      type: 'open',
      ref: { kind: 'recovery', accountKey: ACCOUNT, target: null },
      title: 'recovery',
    });
  });
});

describe('placing a recovery window', () => {
  it('floats with no settings, whatever openIn says', () => {
    const settings = { ...DEFAULT_SETTINGS, openIn: 'here' } as const;

    expect(resolvePlacement(settings, 'recovery', null)).toBe('float');
  });

  it('is a kind the reader can place', () => {
    expect(isPlaceableKind('recovery')).toBe(true);
  });
});

describe('the desk with a recovery window', () => {
  it('does not save the window or its float', () => {
    const state = appReducer(initialAppState(), {
      type: 'openPlaced',
      action: recoveryWindowOpen(ACCOUNT),
      placement: 'float',
    });

    const snapshot = toSnapshot(state, 1000);

    expect(snapshot.windows.map((win) => win.ref.kind)).toStrictEqual([]);
    expect(snapshot.layout.desktops.flatMap((desktop) => desktop.floats)).toStrictEqual([]);
  });
});
