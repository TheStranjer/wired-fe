/**
 * Tests for who hears a notifications place advance (decision 22): at once
 * when the reader reaches it, and again when the server holds it.
 */
import { describe, expect, it } from 'vitest';

import { createPlaceKeeper, type PlaceReach } from './placeKeeper';
import type { PlaceTarget } from './readingPlace';
import { capabilitiesOn } from '../capabilities/testCapabilities';
import { manualAfter, serveMarkers } from '../test/readingPlace';
import { LAIN, unreadSession } from '../test/unread';

const HOME: PlaceTarget = { accountKey: LAIN.key, timeline: 'home' };
const NOTIFS: PlaceTarget = { accountKey: LAIN.key, timeline: 'notifications' };

/** A keeper over a Wired with both markers, and what its listener heard. */
function watched() {
  const flags = ['homeMarker', 'notificationsMarker'] as const;
  const { deps } = unreadSession(capabilitiesOn('wired', flags));
  const timer = manualAfter();
  const keeper = createPlaceKeeper({
    store: deps.places,
    profiles: deps.profiles,
    refresh: deps.refresh,
    after: timer.after,
  });
  const heard: PlaceReach[] = [];
  const unwatch = keeper.watch((_accountKey, reach) => {
    heard.push(reach);
  });
  return { keeper, timer, heard, unwatch };
}

describe('placeKeeper watchers', () => {
  it('hear a notifications place here, then on the server', async () => {
    serveMarkers();
    const { keeper, timer, heard } = watched();

    keeper.advance(NOTIFS, '20');
    keeper.advance(NOTIFS, '20');

    expect(heard).toStrictEqual(['local']);

    timer.run(30_000);

    await expect.poll(() => heard).toStrictEqual(['local', 'server']);
  });

  it('hear nothing of a home place, here or on the server', async () => {
    const markers = serveMarkers();
    const { keeper, heard } = watched();

    keeper.advance(HOME, '10');
    keeper.leave();

    await expect.poll(() => markers.writes).toHaveLength(1);

    expect(heard).toStrictEqual([]);
  });

  it('hear a server that another client already took past the place', async () => {
    const markers = serveMarkers({ notifications: '50' });
    const { keeper, timer, heard } = watched();

    keeper.advance(NOTIFS, '40');
    timer.run(30_000);

    await expect.poll(() => heard).toStrictEqual(['local', 'server']);

    expect(markers.writes).toStrictEqual([]);
  });

  it('hear an adopted notifications place once, as here and on the server', () => {
    const { keeper, heard } = watched();

    keeper.adopt(NOTIFS, '30');
    keeper.adopt(NOTIFS, '30');
    keeper.adopt(NOTIFS, '20');
    keeper.adopt(HOME, '30');

    expect(heard).toStrictEqual(['local', 'server']);
  });

  it('hear nothing after they stop watching', () => {
    const { keeper, heard, unwatch } = watched();

    unwatch();
    keeper.advance(NOTIFS, '20');
    keeper.stop();

    expect(heard).toStrictEqual([]);
  });
});
