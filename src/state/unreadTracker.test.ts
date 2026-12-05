/**
 * Tests for when the unread counts are taken again (decision 22): sign-in, a
 * place advancing, the 30 s throttle of the server's counts, and stale answers.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import {
  createUnreadTracker,
  REAL_TRACKER_CLOCK,
  REFETCH_MS,
  type UnreadTracker,
} from './unreadTracker';
import type { FeatureFlag } from '../capabilities/capabilities';
import { capabilitiesOn } from '../capabilities/testCapabilities';
import { manualAfter } from '../test/readingPlace';
import { server } from '../test/server';
import { LAIN, ORIGIN, serveUnread, unreadSession } from '../test/unread';

const KEY = LAIN.key;

/** Serve a count whose first answer waits to be released; each answers its own number. */
function serveHeldCount(): {
  readonly seen: { asked: number; answered: number[] };
  readonly release: () => void;
} {
  const first = Promise.withResolvers<undefined>();
  const seen: { asked: number; answered: number[] } = { asked: 0, answered: [] };
  server.use(
    http.get(`${ORIGIN}/api/v2/notifications/unread_count`, async () => {
      seen.asked += 1;
      const mine = seen.asked;
      if (mine === 1) {
        await first.promise;
      }
      seen.answered.push(mine);
      return HttpResponse.json({ count: mine });
    }),
  );
  return {
    seen,
    release: (): void => {
      first.resolve(undefined);
    },
  };
}

/** A tracker over `lain` on an instance carrying `flags`, with a clock run by hand. */
function tracking(flags: readonly FeatureFlag[] = ['unreadCount']) {
  const { session, deps } = unreadSession(capabilitiesOn('wired', flags));
  const timer = manualAfter();
  const clock = { time: 0 };
  const tracker = createUnreadTracker({ ...deps, after: timer.after, now: () => clock.time });
  const count = (): number | undefined => session.state.unread.get(KEY)?.count;
  return { tracker, timer, clock, count, places: deps.places };
}

/** The ways a tracker lets a waiting refetch go. */
const END: Record<'refresh' | 'stop' | 'signedIn', (tracker: UnreadTracker) => void> = {
  refresh: (tracker) => {
    tracker.refresh([KEY]);
  },
  stop: (tracker) => {
    tracker.stop();
    tracker.stop();
  },
  signedIn: (tracker) => {
    tracker.signedIn([]);
  },
};

describe(createUnreadTracker, () => {
  it('counts an account once when it signs in, and again after it left', async () => {
    const served = serveUnread({ count: 3 });
    const { tracker, count } = tracking();

    tracker.signedIn([KEY]);
    tracker.signedIn([KEY]);

    await expect.poll(count).toBe(3);

    expect(served.asked).toStrictEqual(['count']);

    tracker.signedIn([]);
    tracker.signedIn([KEY]);

    await expect.poll(() => served.asked).toHaveLength(2);
  });

  it('asks a server count again as the server takes a place, once per 30 s', async () => {
    const served = serveUnread({ count: 3 });
    const { tracker, timer, clock, count } = tracking();
    tracker.signedIn([KEY]);

    await expect.poll(count).toBe(3);

    served.answers.count = 1;

    clock.time = 10_000;
    tracker.advanced(KEY, 'server');
    tracker.advanced(KEY, 'server');

    expect(timer.waiting(REFETCH_MS - 10_000)).toBe(1);
    expect(served.asked).toHaveLength(1);

    clock.time = REFETCH_MS;
    timer.run(REFETCH_MS - 10_000);

    await expect.poll(count).toBe(1);

    served.answers.count = 0;
    clock.time = 2 * REFETCH_MS;
    tracker.advanced(KEY, 'server');

    await expect.poll(count).toBe(0);
  });

  it("does not ask a server count again for the reader's own place", async () => {
    const served = serveUnread({ count: 3 });
    const { tracker, count, places, clock } = tracking();
    tracker.signedIn([KEY]);

    await expect.poll(count).toBe(3);

    clock.time = REFETCH_MS;

    tracker.advanced(KEY, 'local');
    places.set(KEY, 'notifications', '9');
    tracker.advanced(KEY, 'local');

    expect(count()).toBe(3);
    expect(served.asked).toHaveLength(1);
  });

  it("recounts a page at once from the reader's place, without asking", async () => {
    const served = serveUnread({ ids: ['12', '11'] });
    const { tracker, count, places, clock } = tracking([]);
    tracker.signedIn([KEY]);

    await expect.poll(count).toBe(2);

    places.set(KEY, 'notifications', '11');
    tracker.advanced(KEY, 'local');
    clock.time = REFETCH_MS;
    tracker.advanced(KEY, 'server');

    expect(count()).toBe(1);
    expect(served.asked).toStrictEqual(['page']);
  });

  it('tells the time by the real clock', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(1234);

    expect(REAL_TRACKER_CLOCK.now()).toBe(1234);

    vi.useRealTimers();
  });

  it('waits for nothing on an account it never counted', () => {
    const { tracker, timer } = tracking();

    tracker.advanced(KEY, 'server');

    expect(timer.waiting(REFETCH_MS)).toBe(0);
  });

  it.each([
    ['asked now', 'refresh'],
    ['stopped', 'stop'],
    ['signed out', 'signedIn'],
  ] as const)('drops a waiting refetch when %s', async (_name, end) => {
    serveUnread({ count: 3 });
    const { tracker, timer, count } = tracking();
    tracker.signedIn([KEY]);

    await expect.poll(count).toBe(3);

    tracker.advanced(KEY, 'server');

    expect(timer.waiting(REFETCH_MS)).toBe(1);

    END[end](tracker);

    expect(timer.waiting(REFETCH_MS)).toBe(0);
  });

  it('keeps only the newest answer', async () => {
    const { seen, release } = serveHeldCount();
    const { tracker, count } = tracking();

    tracker.refresh([KEY]);

    await expect.poll(() => seen.asked).toBe(1);

    tracker.refresh([KEY]);

    await expect.poll(count).toBe(2);

    release();

    await expect.poll(() => seen.answered).toStrictEqual([2, 1]);

    expect(count()).toBe(2);
  });

  it('keeps the old count when it cannot count', async () => {
    const served = serveUnread({ count: 3 });
    const { tracker, count } = tracking();
    tracker.refresh([KEY]);

    await expect.poll(count).toBe(3);

    served.answers.count = { fail: 500 };

    tracker.refresh([KEY]);

    await expect.poll(() => served.asked).toHaveLength(2);

    expect(count()).toBe(3);
  });
});
