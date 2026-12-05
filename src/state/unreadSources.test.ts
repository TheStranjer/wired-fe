/**
 * Tests for where an unread count comes from (decision 22): the server count,
 * Pleroma's marker count, the first page past the place, and the flags a 404
 * or 501 drops.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { initialAppState } from './appState';
import { countUnread } from './unreadSources';
import pleromaMarkers from '../api/fixtures/markers/pleroma.json';
import type { FeatureFlag } from '../capabilities/capabilities';
import { capabilitiesOn } from '../capabilities/testCapabilities';
import { server } from '../test/server';
import { LAIN, markerAt, ORIGIN, serveUnread, unreadSession } from '../test/unread';

const WIRED: readonly FeatureFlag[] = ['unreadCount', 'notificationsMarker'];

/** `lain` on an instance carrying `flags`. */
function on(flags: readonly FeatureFlag[] = WIRED): ReturnType<typeof unreadSession> {
  return unreadSession(capabilitiesOn('wired', flags));
}

/** The flags `lain`'s instance still has. */
function flagsOf({ session }: ReturnType<typeof unreadSession>): ReadonlySet<FeatureFlag> {
  return session.state.profiles.get(ORIGIN)?.capabilities.features ?? new Set();
}

/** The ids `n` down to 1. */
function ids(n: number): readonly string[] {
  return Array.from({ length: n }, (_value, index) => String(n - index));
}

describe(countUnread, () => {
  it('takes the server count where the instance has one', async () => {
    const served = serveUnread({ count: 4 });

    await expect(countUnread(on().deps, LAIN.key)).resolves.toMatchObject({
      source: 'server',
      count: 4,
    });
    expect(served.asked).toStrictEqual(['count']);
  });

  it("takes Pleroma's marker count where there is no server count", async () => {
    const served = serveUnread({ markers: pleromaMarkers });
    const { deps } = on(['notificationsMarker']);

    await expect(countUnread(deps, LAIN.key)).resolves.toMatchObject({
      source: 'marker',
      count: 5,
    });
    expect(served.asked).toStrictEqual(['markers']);
  });

  it.each([
    ['the marker', '11', '10'],
    ['the local place', '10', '11'],
  ])('counts the page past %s when it is newer', async (_name, marker, local) => {
    serveUnread({ markers: markerAt(marker), ids: ['12', '11', '10'] });
    const { deps } = on(['notificationsMarker']);
    deps.places.set(LAIN.key, 'notifications', local);

    await expect(countUnread(deps, LAIN.key)).resolves.toMatchObject({ source: 'page', count: 1 });
  });

  it('counts past the local place alone without markers, capped at a full page', async () => {
    const served = serveUnread({ ids: ids(40) });

    await expect(countUnread(on([]).deps, LAIN.key)).resolves.toMatchObject({
      source: 'page',
      count: 40,
      capped: true,
    });
    expect(served.asked).toStrictEqual(['page']);
  });

  it('counts the page where the server keeps no marker yet', async () => {
    serveUnread({ ids: ['2', '1'] });

    await expect(countUnread(on(['notificationsMarker']).deps, LAIN.key)).resolves.toMatchObject({
      source: 'page',
      count: 2,
    });
  });

  it.each([404, 501])('drops unreadCount on %d and falls back', async (status) => {
    const served = serveUnread({ count: { fail: status }, markers: markerAt('1', 2) });
    const lain = on();

    await expect(countUnread(lain.deps, LAIN.key)).resolves.toMatchObject({
      source: 'marker',
      count: 2,
    });
    expect(served.asked).toStrictEqual(['count', 'markers']);
    expect(flagsOf(lain)).toStrictEqual(new Set(['notificationsMarker']));
  });

  it('drops the marker flags of an instance without markers and counts the page', async () => {
    serveUnread({ markers: { fail: 404 }, ids: ['2'] });
    const lain = on(['notificationsMarker', 'homeMarker']);

    await expect(countUnread(lain.deps, LAIN.key)).resolves.toMatchObject({ count: 1 });
    expect(flagsOf(lain)).toStrictEqual(new Set());
  });

  it.each([
    ['server count', { count: { fail: 500 } }, WIRED],
    ['marker', { markers: { fail: 500 } }, ['notificationsMarker']],
    ['page', { ids: { fail: 500 } }, []],
  ] as const)('keeps the old count when the %s fails', async (_name, answers, flags) => {
    serveUnread(answers);
    const lain = on(flags);

    await expect(countUnread(lain.deps, LAIN.key)).resolves.toBeNull();
    expect(flagsOf(lain)).toStrictEqual(new Set<FeatureFlag>(flags));
  });

  it.each([
    ['/api/v2/notifications/unread_count', WIRED],
    ['/api/v1/markers', ['notificationsMarker']],
  ] as const)('ignores a 404 from %s after signing out', async (path, flags) => {
    const lain = on(flags);
    server.use(
      http.get(`${ORIGIN}${path}`, () => {
        lain.session.state = initialAppState();
        return HttpResponse.json({ error: 'no' }, { status: 404 });
      }),
    );

    await expect(countUnread(lain.deps, LAIN.key)).resolves.toBeNull();
  });
});
