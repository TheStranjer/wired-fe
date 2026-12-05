/**
 * The decision table for asking about a place read elsewhere (decision 22).
 */
import { describe, expect, it } from 'vitest';

import type { AppState } from './appState';
import { checkPlaces } from './placeCheck';
import type { AppAction } from './reducer';
import { capabilitiesOn } from '../capabilities/testCapabilities';
import { signedInOn } from '../test/backendSessions';
import { post } from '../test/feedHost';
import { status } from '../test/fixtures';
import { HOME_FEED, HOME_ID, OPEN_FEED, OPEN_HOME, placeSession } from '../test/placeSync';
import { ACCOUNT, serveMarkers } from '../test/readingPlace';

const HOME = { accountKey: ACCOUNT.key, timeline: 'home' } as const;
const NOTIFS = { accountKey: ACCOUNT.key, timeline: 'notifications' } as const;
const ASK = { accountKey: ACCOUNT.key, id: '30', version: 1 };

/** Signed in keeping both markers, the actions of `open` applied. */
function signedIn(open: readonly AppAction[] = [OPEN_HOME]) {
  const capabilities = capabilitiesOn('wired', ['homeMarker', 'notificationsMarker']);
  return placeSession([...signedInOn(ACCOUNT, capabilities), ...open]);
}

/** A page of statuses with `ids`, newest first, in the home window. */
function page(ids: readonly string[]): AppAction {
  const statuses = ids.map((one) => status(one));
  return { type: 'statuses', windowId: HOME_ID, statuses, where: 'newer' };
}

/** The id of the window of kind `kind` in `state`. */
function windowOfKind(state: AppState, kind: string): string {
  return String(state.windows.windows.find((win) => win.ref.kind === kind)?.id);
}

describe('whether to ask', () => {
  it('asks about a newer place read elsewhere', async () => {
    serveMarkers({ home: '30' });
    const session = signedIn();
    session.store.set(ACCOUNT.key, 'home', '20');

    await expect(checkPlaces(session)).resolves.toStrictEqual({ asks: [ASK], failed: false });
  });

  it.each(['30', '31'])('does not ask while this tab is at %s', async (place) => {
    serveMarkers({ home: '30' });
    const session = signedIn();
    session.keeper.adopt(HOME, place);

    await expect(checkPlaces(session)).resolves.toStrictEqual({ asks: [], failed: false });
  });

  it('does not ask about the version this tab wrote', async () => {
    const session = signedIn();
    serveMarkers({ home: '8', written: 5 });
    session.keeper.advance(HOME, '10');
    session.timer.run(30_000);

    await expect.poll(() => session.keeper.knowsVersion(ACCOUNT.key, 5)).toBe(true);

    serveMarkers({ home: '30', version: 5 });

    await expect(checkPlaces(session)).resolves.toStrictEqual({ asks: [], failed: false });
  });

  it('does not ask about a dismissed version, but about a newer one', async () => {
    const session = signedIn();
    serveMarkers({ home: '30' });
    session.keeper.dismiss(ACCOUNT.key, 1);

    await expect(checkPlaces(session)).resolves.toStrictEqual({ asks: [], failed: false });
    expect(session.store.dismissed(ACCOUNT.key)).toBe(1);

    serveMarkers({ home: '40', version: 2 });

    await expect(checkPlaces(session)).resolves.toStrictEqual({
      asks: [{ accountKey: ACCOUNT.key, id: '40', version: 2 }],
      failed: false,
    });
  });

  it('remembers a version dismissed in an earlier session', () => {
    const session = signedIn();
    session.store.dismiss(ACCOUNT.key, 3);

    expect(session.keeper.knowsVersion(ACCOUNT.key, 3)).toBe(true);
    expect(session.keeper.knowsVersion(ACCOUNT.key, 4)).toBe(false);
  });

  it.each([
    ['visible at the bottom', '30'],
    ['above the reader’s position', '40'],
  ])('adopts a place %s without asking', async (_name, bottom) => {
    serveMarkers({ home: '30' });
    const session = signedIn([OPEN_HOME, page(['40', '30', '20'])]);
    session.screens.mount(HOME_ID, { current: { bottomEntry: () => bottom } });

    await expect(checkPlaces(session)).resolves.toStrictEqual({ asks: [], failed: false });
    expect(session.keeper.current(HOME)).toBe('30');
  });

  it.each([
    ['older than the place', '20'],
    ['not among the lines', '99'],
    ['unknown', null],
  ])('asks while the bottom entry is %s', async (_name, bottom) => {
    serveMarkers({ home: '30' });
    const session = signedIn([OPEN_HOME, page(['40', '30', '20'])]);
    session.screens.mount(HOME_ID, { current: { bottomEntry: () => bottom } });
    session.screens.mount(HOME_ID, { current: null });

    await expect(checkPlaces(session)).resolves.toStrictEqual({ asks: [ASK], failed: false });
  });

  it.each([
    ['asks, counting only the account’s posts', '20', [ASK]],
    ['does not ask once past an account’s post', '40', []],
  ])('in a feed %s', async (_name, own, asks) => {
    serveMarkers({ home: '30' });
    const session = signedIn(OPEN_FEED);
    const feed = windowOfKind(session.getState(), 'feed');
    const [source] = HOME_FEED.sources;
    // Newest first: the bottom line is someone else's post, the account's above it.
    const items = [
      { status: post('50', 2), accountKey: 'someone else' },
      { status: post(own, 1), accountKey: ACCOUNT.key },
    ].map((item) => ({ ...item, kind: 'post' as const, source, seenBy: [item.accountKey] }));
    session.dispatch({ type: 'feed', windowId: feed, items, cursors: {} });
    // A feed marks its lines by key.
    session.screens.mount(feed, { current: { bottomEntry: () => 'post:50' } });

    await expect(checkPlaces(session)).resolves.toStrictEqual({ asks, failed: false });
  });

  it('adopts a newer notifications place without asking', async () => {
    serveMarkers({ notifications: '50' });
    const session = signedIn();
    session.store.set(ACCOUNT.key, 'notifications', '40');

    await expect(checkPlaces(session)).resolves.toStrictEqual({ asks: [], failed: false });
    expect(session.store.get(ACCOUNT.key, 'notifications')).toBe('50');
    expect(session.keeper.current(NOTIFS)).toBe('50');
  });
});
