/**
 * Tests for when the app counts unread notifications (decision 22): sign-in,
 * return to the tab, `online`, the 5-minute poll and a moved reading place.
 */
import { act, render } from '@testing-library/react';
import type { JSX } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { UNREAD_POLL_MS, useUnreadCounts } from './useUnreadCounts';
import { capabilitiesOn } from '../capabilities/testCapabilities';
import type { PlaceStore } from '../lib/placeTimeline';
import { type AppState, initialAppState } from '../state/appState';
import { type AppAction, appReducer } from '../state/reducer';
import { AppStateProvider, useAppDispatch, useAppState } from '../state/StateContext';
import { createPlaceStore } from '../storage/readingPlaces';
import { accountOn, signedInOn } from '../test/backendSessions';
import { manualScheduler } from '../test/manualScheduler';
import { manualAfter } from '../test/readingPlace';
import { LAIN, serveUnread, unreadStore } from '../test/unread';
import {
  type ReadingPlaces,
  ReadingPlacesProvider,
  useReadingPlaces,
} from '../views/ReadingPlaces';
import { RESUME_AFTER_MS } from '../views/useFilters';

const BOB = accountOn('https://other.example', 'bob');
const GHOST = accountOn('https://unknown.example', 'ghost');

/** lain and bob on counting instances, and ghost on an instance not yet known. */
function session(): AppState {
  const capabilities = capabilitiesOn('wired', ['unreadCount']);
  const actions: readonly AppAction[] = [
    ...signedInOn(LAIN, capabilities),
    ...signedInOn(BOB, capabilities).slice(1),
    { type: 'accounts', accounts: [LAIN, BOB, GHOST], activeKey: LAIN.key },
  ];
  return actions.reduce(appReducer, initialAppState());
}

/** The mounted app as the test reaches it. */
type Live = {
  state: AppState;
  dispatch: (action: AppAction) => void;
  places: ReadingPlaces | null;
};

/** What a test reaches the mounted hook with. */
type Mounted = {
  readonly live: Live;
  readonly poll: ReturnType<typeof manualScheduler>;
  readonly clock: HandClock;
  /** How many requests lain's and bob's instances had. */
  readonly asked: () => readonly number[];
  /** The counts of lain, bob and ghost. */
  readonly counts: () => readonly (number | undefined)[];
  readonly unmount: () => void;
};

/** Mount the hook, inside the reading places unless `bare`. */
function mount(bare = false): Mounted {
  const lain = serveUnread({ count: 3 });
  const bob = serveUnread({ count: 1 }, BOB.origin);
  const poll = manualScheduler();
  const clock = handClock();
  const places: PlaceStore = createPlaceStore(unreadStore());
  const deps = {
    places,
    profiles: unreadStore(),
    clock: { schedule: poll.schedule, after: manualAfter().after, now: clock.now },
  };
  const live: Live = { state: session(), dispatch: () => undefined, places: null };
  function Counting(): JSX.Element | null {
    useUnreadCounts(deps);
    live.state = useAppState();
    live.dispatch = useAppDispatch();
    live.places = useReadingPlaces();
    return null;
  }
  const view = render(
    <AppStateProvider initial={live.state}>
      {bare ? (
        <Counting />
      ) : (
        <ReadingPlacesProvider after={manualAfter().after} profiles={unreadStore()} store={places}>
          <Counting />
        </ReadingPlacesProvider>
      )}
    </AppStateProvider>,
  );
  const asked = (): readonly number[] => [lain.asked.length, bob.asked.length];
  const counts = (): readonly (number | undefined)[] =>
    [LAIN, BOB, GHOST].map((account) => live.state.unread.get(account.key)?.count);
  return { live, poll, clock, asked, counts, unmount: view.unmount };
}

/** A clock a test moves by hand. */
type HandClock = { readonly now: () => number; readonly pass: (ms: number) => void };

/** A clock standing at 0. */
function handClock(): HandClock {
  let time = 0;
  return {
    now: () => time,
    pass: (ms) => {
      time += ms;
    },
  };
}

/** Hide the tab, let `ms` pass on `clock`, and show it again. */
function away(clock: HandClock, ms: number): void {
  const visibility = vi.spyOn(document, 'visibilityState', 'get');
  act(() => {
    visibility.mockReturnValue('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    clock.pass(ms);
    visibility.mockReturnValue('visible');
    document.dispatchEvent(new Event('visibilitychange'));
  });
}

describe(useUnreadCounts, () => {
  it('counts every account whose instance is known, on start', async () => {
    const app = mount();

    await expect.poll(app.counts).toStrictEqual([3, 1, undefined]);

    expect(app.asked()).toStrictEqual([1, 1]);
    expect(app.poll.intervals).toStrictEqual([UNREAD_POLL_MS]);
  });

  it('leaves out an account whose token was refused', async () => {
    const app = mount(true);

    await expect.poll(app.counts).toStrictEqual([3, 1, undefined]);

    act(() => {
      app.live.dispatch({ type: 'accountExpired', accountKey: BOB.key });
    });
    act(() => {
      window.dispatchEvent(new Event('online'));
    });

    await expect.poll(app.asked).toStrictEqual([2, 1]);
  });

  it('counts all again after two minutes hidden, not sooner', async () => {
    const app = mount();

    await expect.poll(app.asked).toStrictEqual([1, 1]);

    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    away(app.clock, RESUME_AFTER_MS - 1);
    away(app.clock, RESUME_AFTER_MS);

    await expect.poll(app.asked).toStrictEqual([2, 2]);
  });

  it('counts all on online, and only accounts without an open stream on the poll', async () => {
    const app = mount();

    await expect.poll(app.asked).toStrictEqual([1, 1]);

    act(() => {
      app.live.dispatch({ type: 'streamStatus', accountKey: LAIN.key, open: true });
    });

    act(() => {
      app.poll.tick();
    });

    await expect.poll(app.asked).toStrictEqual([1, 2]);

    act(() => {
      window.dispatchEvent(new Event('online'));
    });

    await expect.poll(app.asked).toStrictEqual([2, 3]);
  });

  it('hears the reading place advance', async () => {
    const app = mount();

    await expect.poll(app.counts).toStrictEqual([3, 1, undefined]);

    act(() => {
      app.live.dispatch({
        type: 'unreadCounted',
        accountKey: LAIN.key,
        unread: { source: 'page', count: 2, capped: false, ids: ['12', '11'] },
      });
    });

    act(() => {
      app.live.places?.keeper.advance({ accountKey: LAIN.key, timeline: 'notifications' }, '11');
    });

    expect(app.counts()).toStrictEqual([1, 1, undefined]);
  });

  it('stops listening and polling when unmounted', async () => {
    const app = mount();

    await expect.poll(app.asked).toStrictEqual([1, 1]);

    app.unmount();
    window.dispatchEvent(new Event('online'));

    expect(app.poll.stop).toHaveBeenCalledTimes(1);
    expect(app.asked()).toStrictEqual([1, 1]);
  });
});
