/**
 * Tests for the session's reading places over the marker endpoints: forward
 * only, the 30 s throttle, leaving the page, the capabilities and failures.
 */
import { describe, expect, it, vi } from 'vitest';

import { type AppState, initialAppState } from './appState';
import { createPlaceKeeper } from './placeKeeper';
import type { PlaceTarget } from './readingPlace';
import { type AppAction, appReducer } from './reducer';
import type { FeatureFlag } from '../capabilities/capabilities';
import { capabilitiesOn } from '../capabilities/testCapabilities';
import { signedInOn } from '../test/backendSessions';
import {
  ACCOUNT,
  manualAfter,
  memoryPlaces,
  memoryStore,
  serveMarkers,
} from '../test/readingPlace';

const HOME: PlaceTarget = { accountKey: ACCOUNT.key, timeline: 'home' };
const NOTIFS: PlaceTarget = { accountKey: ACCOUNT.key, timeline: 'notifications' };

/** A keeper over an instance carrying `flags`, with everything it touches. */
function keeping(flags: readonly FeatureFlag[] = ['homeMarker', 'notificationsMarker']) {
  const session = { state: initialAppState() };
  session.state = signedInOn(ACCOUNT, capabilitiesOn('wired', flags)).reduce(
    appReducer,
    session.state,
  );
  const dispatch = vi.fn<(action: AppAction) => void>();
  const timer = manualAfter();
  const store = memoryPlaces();
  const keeper = createPlaceKeeper({
    store,
    profiles: memoryStore(),
    after: timer.after,
    refresh: { refresher: null, dispatch, getState: (): AppState => session.state },
  });
  return { keeper, timer, store, dispatch, session };
}

describe(createPlaceKeeper, () => {
  it('stores a place locally at once and never an older one', () => {
    const { keeper, store } = keeping();

    keeper.advance(HOME, '10');
    keeper.advance(HOME, '9');

    expect(store.get(ACCOUNT.key, 'home')).toBe('10');
  });

  it('writes the newest places once per 30 s', async () => {
    const markers = serveMarkers();
    const { keeper, timer } = keeping();

    keeper.advance(HOME, '10');
    keeper.advance(HOME, '11');
    keeper.advance(NOTIFS, '20');

    expect(timer.waiting(30_000)).toBe(1);
    expect(markers.writes).toStrictEqual([]);

    timer.run(30_000);

    await expect
      .poll(() => markers.writes)
      .toStrictEqual([{ home: { last_read_id: '11' }, notifications: { last_read_id: '20' } }]);

    expect(markers.reads).toStrictEqual([['home', 'notifications']]);
  });

  it('does not write over a place another client has moved past', async () => {
    const markers = serveMarkers({ home: '50' });
    const { keeper, timer } = keeping();

    keeper.advance(HOME, '40');
    keeper.advance(NOTIFS, '20');
    timer.run(30_000);

    await expect
      .poll(() => markers.writes)
      .toStrictEqual([{ notifications: { last_read_id: '20' } }]);
  });

  it('queues nothing older than what the server was read to hold', async () => {
    serveMarkers({ home: '50' });
    const { keeper, timer } = keeping();
    await keeper.read(HOME);

    keeper.advance(HOME, '45');

    expect(timer.waiting(30_000)).toBe(0);
  });

  it('writes only the timelines the instance keeps', async () => {
    const markers = serveMarkers();
    const { keeper, timer } = keeping(['notificationsMarker']);

    keeper.advance(HOME, '10');
    timer.run(30_000);

    expect(markers.reads).toStrictEqual([]);

    keeper.advance(NOTIFS, '20');
    timer.run(30_000);

    await expect
      .poll(() => markers.writes)
      .toStrictEqual([{ notifications: { last_read_id: '20' } }]);
  });

  it('retries a failed write at the next save', async () => {
    const markers = serveMarkers({ failReads: [500], failWrites: [500] });
    const { keeper, timer, dispatch } = keeping();

    keeper.advance(HOME, '10');
    timer.run(30_000);

    await expect.poll(() => markers.writes).toHaveLength(1);

    keeper.advance(HOME, '10');
    timer.run(30_000);

    await expect.poll(() => markers.writes).toHaveLength(2);

    expect(markers.writes[1]).toStrictEqual({ home: { last_read_id: '10' } });
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('writes at once with keepalive on leaving, once however often asked', async () => {
    const markers = serveMarkers();
    const { keeper, timer } = keeping();
    const fetched = vi.spyOn(globalThis, 'fetch');
    keeper.advance(HOME, '10');

    keeper.leave();
    keeper.leave();

    expect(fetched).toHaveBeenCalledTimes(1);
    expect(fetched.mock.calls[0]?.[1]).toMatchObject({ method: 'POST', keepalive: true });
    expect(timer.waiting(30_000)).toBe(0);

    await expect.poll(() => markers.writes).toHaveLength(1);
  });

  it('drops its waiting write when stopped', () => {
    const { keeper, timer } = keeping();
    keeper.advance(HOME, '10');

    keeper.stop();

    expect(timer.waiting(30_000)).toBe(0);
  });

  it.each([
    ['server', '30', '20'],
    ['local', '20', '30'],
  ])('reads the newer place when the %s one is', async (_name, server, local) => {
    serveMarkers({ home: server });
    const { keeper, store } = keeping();
    store.set(ACCOUNT.key, 'home', local);

    await expect(keeper.read(HOME)).resolves.toBe('30');
  });

  it('reads the local place alone where the server keeps no marker', async () => {
    const markers = serveMarkers({ home: '30' });
    const { keeper, store } = keeping(['notificationsMarker']);
    store.set(ACCOUNT.key, 'home', '20');

    await expect(keeper.read(HOME)).resolves.toBe('20');
    expect(markers.reads).toStrictEqual([]);
  });

  it('reads no place when neither side has one', async () => {
    serveMarkers();
    const { keeper } = keeping();

    await expect(keeper.read(HOME)).resolves.toBeUndefined();
  });

  it('drops the marker flags of an instance that does not serve markers', async () => {
    serveMarkers({ failReads: [404] });
    const { keeper, dispatch } = keeping();

    await expect(keeper.read(HOME)).resolves.toBeUndefined();
    expect(dispatch).toHaveBeenCalledTimes(1);
    expect(dispatch.mock.calls[0]?.[0]).toMatchObject({
      type: 'profile',
      profile: { capabilities: { features: new Set() } },
    });
  });

  it('ignores a failure for an account signed out meanwhile', async () => {
    serveMarkers({ failReads: [404] });
    const { keeper, dispatch, session } = keeping();

    const reading = keeper.read(HOME);
    session.state = initialAppState();

    await expect(reading).resolves.toBeUndefined();
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('remembers which windows were restored', () => {
    const { keeper } = keeping();

    keeper.markRestored('home');

    expect(keeper.isRestored('home')).toBe(true);
    expect(keeper.isRestored('other')).toBe(false);
  });
});

describe('the place of a feed', () => {
  const place = (id: string, at: number) => ({ id, accountKey: ACCOUNT.key, source: 'local', at });

  it('only moves forward in time', () => {
    const { keeper } = keeping();

    keeper.advanceFeed('f1', place('b', 2));
    keeper.advanceFeed('f1', place('a', 1));

    expect(keeper.readFeed('f1')).toStrictEqual(place('b', 2));

    keeper.advanceFeed('f1', place('c', 3));

    expect(keeper.readFeed('f1')).toStrictEqual(place('c', 3));
  });
});
