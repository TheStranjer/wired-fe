/**
 * Tests for who is checked for a place read elsewhere (decision 22).
 */
import { describe, expect, it } from 'vitest';

import { checkPlaces } from './placeCheck';
import type { AppAction } from './reducer';
import type { Capabilities, FeatureFlag } from '../capabilities/capabilities';
import { capabilitiesOn } from '../capabilities/testCapabilities';
import { accountOn, signedInOn } from '../test/backendSessions';
import { OPEN_FEED, OPEN_HOME, placeSession } from '../test/placeSync';
import { ACCOUNT, serveMarkers } from '../test/readingPlace';

const BOTH: Capabilities = capabilitiesOn('wired', ['homeMarker', 'notificationsMarker']);
const ASK = { accountKey: ACCOUNT.key, id: '30', version: 1 };

/** Signed in with `flags`, the actions of `open` applied. */
function signedIn(
  open: readonly AppAction[] = [OPEN_HOME],
  flags: readonly FeatureFlag[] = ['homeMarker', 'notificationsMarker'],
) {
  return placeSession([...signedInOn(ACCOUNT, capabilitiesOn('wired', flags)), ...open]);
}

describe('who is checked', () => {
  it('reads the home and notifications markers of an account showing its home', async () => {
    const markers = serveMarkers();

    await expect(checkPlaces(signedIn())).resolves.toStrictEqual({ asks: [], failed: false });
    expect(markers.reads).toStrictEqual([['home', 'notifications']]);
  });

  it('reads only the home marker where notifications keep none', async () => {
    const markers = serveMarkers();

    await checkPlaces(signedIn([OPEN_HOME], ['homeMarker']));

    expect(markers.reads).toStrictEqual([['home']]);
  });

  it.each([
    ['without the capability', signedIn([OPEN_HOME], ['notificationsMarker'])],
    ['without a home window', signedIn([])],
    ['whose feed is gone', signedIn([...OPEN_FEED, { type: 'settings', settings: { feeds: [] } }])],
    [
      'whose feed window names no feed',
      signedIn([
        {
          type: 'windows',
          action: {
            type: 'open',
            ref: { kind: 'feed', accountKey: null, target: null },
            title: 'x',
          },
        },
      ]),
    ],
  ])('skips an account %s', async (_name, session) => {
    const markers = serveMarkers({ home: '30' });

    await expect(checkPlaces(session)).resolves.toStrictEqual({ asks: [], failed: false });
    expect(markers.reads).toStrictEqual([]);
  });

  it('checks an account whose home is only in a feed', async () => {
    serveMarkers({ home: '30' });

    await expect(checkPlaces(signedIn(OPEN_FEED))).resolves.toStrictEqual({
      asks: [ASK],
      failed: false,
    });
  });

  it('puts the focused window’s account first', async () => {
    serveMarkers({ home: '30' });
    const other = accountOn('https://wired.example', 'alice');
    const session = placeSession([
      { type: 'accounts', accounts: [ACCOUNT, other], activeKey: ACCOUNT.key },
      { type: 'profile', profile: { origin: other.origin, title: 'Test', capabilities: BOTH } },
      OPEN_HOME,
      {
        type: 'windows',
        action: {
          type: 'open',
          ref: { kind: 'home', accountKey: other.key, target: null },
          title: 'home/alice',
        },
      },
    ]);

    const { asks } = await checkPlaces(session);

    expect(asks.map((ask) => ask.accountKey)).toStrictEqual([other.key, ACCOUNT.key]);
  });

  it('says when an account’s markers could not be read', async () => {
    serveMarkers({ failReads: [500] });

    await expect(checkPlaces(signedIn())).resolves.toStrictEqual({ asks: [], failed: true });
  });
});
