import { describe, expect, it } from 'vitest';

import { initialAppState } from './appState';
import type { LineData } from './buffer';
import { entryIdsOf, keepsMarker, newerPlace, placeTargetOf, restoreStep } from './readingPlace';
import { type AppAction, appReducer } from './reducer';
import { capabilitiesOn } from '../capabilities/testCapabilities';
import { signedInOn } from '../test/backendSessions';
import { notification, status, TEST_DATE } from '../test/fixtures';
import { ACCOUNT } from '../test/readingPlace';
import { type WindowRef, windowId } from '../windows/model';

const HOME: WindowRef = { kind: 'home', accountKey: ACCOUNT.key, target: null };
const NOTIFS: WindowRef = { kind: 'notifications', accountKey: ACCOUNT.key, target: null };
const LOCAL: WindowRef = { kind: 'local', accountKey: ACCOUNT.key, target: null };

const OPENED: readonly AppAction[] = [HOME, NOTIFS, LOCAL].map((ref) => ({
  type: 'windows',
  action: { type: 'open', ref, title: ref.kind },
}));

/** Signed in on Pleroma, with a home, a notifications and a local window. */
const STATE = [
  ...signedInOn(ACCOUNT, capabilitiesOn('pleroma', ['notificationsMarker'])),
  ...OPENED,
].reduce(appReducer, initialAppState());

describe(newerPlace, () => {
  it.each([
    ['9', '10', '10'],
    ['10', '9', '10'],
    [undefined, '9', '9'],
    ['9', undefined, '9'],
    [undefined, undefined, undefined],
  ])('of %s and %s is %s', (a, b, newer) => {
    expect(newerPlace(a, b)).toBe(newer);
  });
});

describe(placeTargetOf, () => {
  it('counts the home and notifications windows of an account', () => {
    expect(placeTargetOf(STATE, windowId(HOME))).toStrictEqual({
      accountKey: ACCOUNT.key,
      timeline: 'home',
    });
    expect(placeTargetOf(STATE, windowId(NOTIFS))).toStrictEqual({
      accountKey: ACCOUNT.key,
      timeline: 'notifications',
    });
  });

  it('counts no other window, no missing one and none without an account', () => {
    const signedOut = OPENED.reduce(appReducer, initialAppState());

    expect(placeTargetOf(STATE, windowId(LOCAL))).toBeNull();
    expect(placeTargetOf(STATE, 'gone')).toBeNull();
    expect(placeTargetOf(signedOut, windowId(HOME))).toBeNull();
  });
});

describe(keepsMarker, () => {
  it('follows the flag of each timeline', () => {
    expect(keepsMarker(STATE, { accountKey: ACCOUNT.key, timeline: 'home' })).toBe(false);
    expect(keepsMarker(STATE, { accountKey: ACCOUNT.key, timeline: 'notifications' })).toBe(true);
    expect(keepsMarker(STATE, { accountKey: 'nobody', timeline: 'home' })).toBe(false);
  });
});

describe(entryIdsOf, () => {
  it('takes a boost’s own id and a notification’s id, and no client message or listen', () => {
    const lines: readonly LineData[] = [
      { kind: 'system', key: 'sys:1', date: new Date(TEST_DATE), level: 'info', text: 'x' },
      {
        kind: 'listen',
        key: 'listen:1',
        scrobble: {
          id: '1',
          account: status('1').account,
          createdAt: TEST_DATE,
          title: 'Duvet',
          artist: null,
          album: null,
          lengthMs: null,
          externalLink: null,
          source: null,
        },
      },
      { kind: 'post', key: 'a', accountKey: null, status: status('7', { reblog: status('3') }) },
      { kind: 'notification', key: 'b', accountKey: null, notification: notification('9', null) },
    ];

    expect(entryIdsOf(lines)).toStrictEqual(['7', '9']);
  });
});

describe(restoreStep, () => {
  const ids = ['10', '12', '14'];

  it.each([
    ['the place itself', { place: '12', pages: 1, exhausted: false }, { kind: 'found', id: '12' }],
    [
      'the entry before an unlisted place',
      { place: '13', pages: 1, exhausted: false },
      { kind: 'found', id: '12' },
    ],
    [
      'the newest for a newer place',
      { place: '99', pages: 1, exhausted: false },
      { kind: 'found', id: '14' },
    ],
    [
      'another page for an older place',
      { place: '9', pages: 4, exhausted: false },
      { kind: 'older' },
    ],
    ['giving up at the page limit', { place: '9', pages: 5, exhausted: false }, { kind: 'giveUp' }],
    ['giving up with nothing older', { place: '9', pages: 1, exhausted: true }, { kind: 'giveUp' }],
  ])('answers %s', (_name, search, step) => {
    expect(restoreStep({ ids, ...search })).toStrictEqual(step);
  });
});
