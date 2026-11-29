/**
 * Tests for the verification window (WFE-399): its ref and title, that it
 * opens as a float unless the reader says otherwise, that the kind can be
 * placed, and that the desk never saves it: its session lives in memory only.
 */
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { initialAppState } from './appState';
import { DeskSnapshotSchema } from './deskSchema';
import { fromSnapshot, toSnapshot } from './deskSnapshot';
import { isPlaceableKind, resolvePlacement } from './placement';
import { appReducer } from './reducer';
import { DEFAULT_SETTINGS } from './settings';
import { verificationWindowOpen } from './verificationWindow';
import { activeDesktop } from '../windows/desktops';
import { windowId } from '../windows/model';

const ACCOUNT = 'https://wired.example#1';

const OPEN = verificationWindowOpen(ACCOUNT, `${ACCOUNT}|$flow`, '@bob:example.org');

/** The desk with the verification window open as a float. */
function desk(): ReturnType<typeof initialAppState> {
  return appReducer(initialAppState(), { type: 'openPlaced', action: OPEN, placement: 'float' });
}

describe(verificationWindowOpen, () => {
  it('targets the session and is titled for the user', () => {
    expect(OPEN).toStrictEqual({
      type: 'open',
      ref: { kind: 'verification', accountKey: ACCOUNT, target: `${ACCOUNT}|$flow` },
      title: 'verify @bob:example.org',
    });
  });
});

describe('placing a verification window', () => {
  it('floats with no settings, whatever openIn says', () => {
    const settings = { ...DEFAULT_SETTINGS, openIn: 'here' } as const;

    expect(resolvePlacement(settings, 'verification', null)).toBe('float');
  });

  it('follows the reader’s own placement for verifications', () => {
    const settings = { ...DEFAULT_SETTINGS, openInByKind: { verification: 'vsplit' } } as const;

    expect(resolvePlacement(settings, 'verification', null)).toBe('vsplit');
  });

  it('is a kind the reader can place', () => {
    expect(isPlaceableKind('verification')).toBe(true);
  });
});

describe('the desk with a verification window', () => {
  it('shows it in a float', () => {
    const floats = activeDesktop(desk().layout).floats.map((float) => float.windowId);

    expect(floats).toStrictEqual([windowId(OPEN.ref)]);
  });

  it('does not save the window or its float', () => {
    const snapshot = toSnapshot(desk(), 1000);

    expect(snapshot.windows.map((win) => win.ref.kind)).toStrictEqual([]);
    expect(snapshot.layout.desktops.flatMap((desktop) => desktop.floats)).toStrictEqual([]);
  });

  it('saves a desk that still parses, and restores it without the window', () => {
    const parsed = v.parse(
      DeskSnapshotSchema,
      JSON.parse(JSON.stringify(toSnapshot(desk(), 1000))),
    );

    expect(fromSnapshot(parsed, []).windows.windows.map((win) => win.ref.kind)).toStrictEqual([
      'status',
    ]);
  });
});
