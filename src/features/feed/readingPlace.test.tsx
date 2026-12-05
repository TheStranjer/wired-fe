/**
 * Tests for a feed window's reading place (decision 22): what reading it moves
 * forward, and where it goes back to when it first loads.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { windowKind } from './windowKind';
import { capabilitiesOn } from '../../capabilities/testCapabilities';
import type { FeedSourceRef } from '../../state/feeds';
import type { AppAction } from '../../state/reducer';
import { AppStateProvider } from '../../state/StateContext';
import { A_HOME, A_LOCAL, B_HOME, post } from '../../test/feedHost';
import {
  Arrive,
  feedSession,
  serveHome,
  serveTwoHomes,
  type StoredFeedPlaces,
  storedFeedPlaces,
} from '../../test/feedPlaces';
import { A_ACCOUNT, A_ORIGIN, B_ACCOUNT, B_ORIGIN, feedWindowId } from '../../test/feedWindow';
import { fakeEntryView, manualAfter, memoryStore } from '../../test/readingPlace';
import { server } from '../../test/server';
import { ReadingPlacesProvider } from '../../views/ReadingPlaces';

const TOO_FAR = 'Your reading place is further back than the last 200 posts.';

/** Both instances detected, keeping no marker. */
const DETECTED: readonly AppAction[] = [A_ORIGIN, B_ORIGIN].map((origin) => ({
  type: 'profile',
  profile: { origin, title: 'Test', capabilities: capabilitiesOn('wired', []) },
}));

/** What a test sets up before the window shows. */
type Setup = StoredFeedPlaces & {
  readonly sources?: readonly FeedSourceRef[];
  /** Whether the instances have been detected. */
  readonly detected?: boolean;
  readonly target?: string | null;
};

/** Show the feed window. */
function show(setup: Setup = {}) {
  const { sources = [A_HOME, B_HOME], detected = true, target = 'f1' } = setup;
  const entries = fakeEntryView();
  const timer = manualAfter();
  const store = storedFeedPlaces(setup);
  const { Component } = windowKind;
  render(
    <AppStateProvider initial={feedSession(detected ? DETECTED : [], sources, target)}>
      <ReadingPlacesProvider
        after={timer.after}
        profiles={memoryStore()}
        store={store}
        view={entries.view}
      >
        <Component windowId={feedWindowId(target)} />
        <Arrive />
      </ReadingPlacesProvider>
    </AppStateProvider>,
  );
  /** Let the scroll rest for a second. */
  const rest = (): void => {
    timer.run(1000);
  };
  const places = () => ({
    a: store.get(A_ACCOUNT.key, 'home'),
    b: store.get(B_ACCOUNT.key, 'home'),
    feed: store.getFeed('f1')?.id,
  });
  return { ...entries, timer, store, rest, places };
}

/** Show the feed with the entries `above` and `bottom` in view, once its restore has ended. */
async function read(above: readonly string[], bottom: string, setup: Setup = {}) {
  const shown = show(setup);
  shown.seen.above = above;
  shown.seen.bottom = bottom;
  await vi.waitFor(() => {
    shown.rest();

    expect(shown.places().feed).toBeDefined();
  });
  return shown;
}

describe('saving the places of a feed', () => {
  it('advances each account from its own entries only', async () => {
    serveTwoHomes();

    const { places } = await read(['post:21', 'post:10'], 'post:23');

    expect(places()).toStrictEqual({ a: '10', b: '23', feed: '23' });
  });

  it('does not move a source with nothing in view', async () => {
    serveTwoHomes();

    const { places } = await read([], 'post:10');

    expect(places()).toStrictEqual({ a: '10', b: undefined, feed: '10' });
  });

  it('saves only its own place for a feed of local timelines', async () => {
    server.use(
      http.get(`${A_ORIGIN}/api/v1/timelines/public`, () => HttpResponse.json([post('40', 4)])),
    );

    const { places, store } = await read([], 'post:40', { sources: [A_LOCAL] });

    expect(places()).toStrictEqual({ a: undefined, b: undefined, feed: '40' });
    expect(store.getFeed('f1')).toMatchObject({ accountKey: A_ACCOUNT.key, source: 'local' });
  });

  it('does not advance as an unfocused feed follows', async () => {
    serveTwoHomes();
    const { places, timer, rest } = await read([], 'post:10');
    rest();
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');

    fireEvent.click(screen.getByRole('button', { name: 'arrive' }));

    const arrived = await screen.findByText('30');

    expect(arrived).toBeInTheDocument();
    expect(timer.waiting(1000)).toBe(0);
    expect(places().a).toBe('10');
  });
});

describe('restoring a feed', () => {
  it('goes to the oldest of the places of its sources', async () => {
    serveTwoHomes();

    const { scrolledTo } = show({ local: ['12', '21'] });

    await expect.poll(() => scrolledTo).toStrictEqual(['post:21']);
  });

  it('counts its own place among them', async () => {
    serveTwoHomes();

    const { scrolledTo } = show({
      local: ['12', '23'],
      own: { id: '10', source: 'home', minutes: 2 },
    });

    await expect.poll(() => scrolledTo).toStrictEqual(['post:10']);
  });

  it('pages older until it finds the place', async () => {
    const asked = serveHome(A_ORIGIN, [['12', 4]], [['11', 3]], [['10', 2]], [['9', 1]]);

    const { scrolledTo } = show({ sources: [A_HOME], local: ['10'] });

    await expect.poll(() => scrolledTo).toStrictEqual(['post:10']);
    expect(asked).toStrictEqual([null, '12', '11']);
  });

  it('gives up after five pages, says so and stays at the newest', async () => {
    const pages = [20, 19, 18, 17, 16, 15, 14].map((id) => [[String(id), id]] as const);
    const asked = serveHome(A_ORIGIN, ...pages);

    const { scrolledTo } = show({ sources: [A_HOME], local: ['14'] });

    const line = await screen.findByText(TOO_FAR);

    expect(line).toBeInTheDocument();
    expect(asked).toHaveLength(5);
    expect(scrolledTo).toStrictEqual([]);
  });

  it('waits for the instances to be known', async () => {
    serveTwoHomes();

    const { scrolledTo, timer, store } = show({ detected: false, local: ['12'] });

    const newest = await screen.findByText('12');
    timer.run(1000);

    expect(newest).toBeInTheDocument();
    expect(scrolledTo).toStrictEqual([]);
    expect(store.getFeed('f1')).toBeUndefined();
  });

  it('stays, with nothing read, in an empty feed', async () => {
    serveHome(A_ORIGIN, []);

    const { timer, places, scrolledTo } = show({ sources: [A_HOME], local: ['10'] });

    // Nothing follows in an empty window: this task is the finished restore's.
    await expect.poll(() => timer.waiting(1000)).toBe(1);

    timer.run(1000);

    expect(places()).toStrictEqual({ a: '10', b: undefined, feed: undefined });
    expect(scrolledTo).toStrictEqual([]);
  });

  it('keeps no place for a window of no saved feed', async () => {
    const { timer } = show({ target: null });

    const missing = await screen.findByText('This feed no longer exists');

    expect(missing).toBeInTheDocument();
    expect(timer.waiting(1000)).toBe(0);
  });
});
