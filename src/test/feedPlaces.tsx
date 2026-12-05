/**
 * What the tests of a feed window's reading place share (decision 22): the home
 * timelines of the two feed accounts as pages, the signed-in session showing
 * the feed, the places stored before it shows, and a post arriving.
 */
import { HttpResponse, http } from 'msw';
import type { JSX } from 'react';

import { A_HOME, feed, post } from './feedHost';
import { A_ACCOUNT, A_ORIGIN, B_ACCOUNT, B_ORIGIN, feedWindowId } from './feedWindow';
import { memoryPlaces } from './readingPlace';
import { server } from './server';
import { type AppState, initialAppState } from '../state/appState';
import type { FeedSourceRef } from '../state/feeds';
import { type AppAction, appReducer } from '../state/reducer';
import { useAppDispatch } from '../state/StateContext';

/** A page of a home timeline: `[id, minute]`, newest first. */
type HomePage = readonly (readonly [string, number])[];

/** The home timeline of `origin` as `pages`; records the `max_id` of each request. */
export function serveHome(
  origin: string,
  ...pages: readonly HomePage[]
): readonly (string | null)[] {
  const asked: (string | null)[] = [];
  const url = `${origin}/api/v1/timelines/home`;
  server.use(
    http.get(url, ({ request }) => {
      const index = asked.push(new URL(request.url).searchParams.get('max_id')) - 1;
      const page = pages[index] ?? [];
      const next = `<${url}?max_id=${String(page.at(-1)?.[0])}>; rel="next"`;
      return HttpResponse.json(
        page.map(([id, minutes]) => post(id, minutes)),
        index < pages.length - 1 ? { headers: { Link: next } } : {},
      );
    }),
  );
  return asked;
}

/** Two homes, oldest first once merged: 21, 10, 23, 12. */
export function serveTwoHomes(): void {
  serveHome(A_ORIGIN, [
    ['12', 4],
    ['10', 2],
  ]);
  serveHome(B_ORIGIN, [
    ['23', 3],
    ['21', 1],
  ]);
}

/** Both accounts signed in, `profiles` detected, the feed over `sources` and a window on `target`. */
export function feedSession(
  profiles: readonly AppAction[],
  sources: readonly FeedSourceRef[],
  target: string | null,
): AppState {
  const actions: readonly AppAction[] = [
    { type: 'accounts', accounts: [A_ACCOUNT, B_ACCOUNT], activeKey: A_ACCOUNT.key },
    ...profiles,
    { type: 'settings', settings: { feeds: [feed(sources)] } },
    {
      type: 'windows',
      action: { type: 'open', ref: { kind: 'feed', accountKey: null, target }, title: '~main' },
    },
  ];
  return actions.reduce(appReducer, initialAppState());
}

/** What was read before the window shows. */
export type StoredFeedPlaces = {
  /** Places already stored: A's home, B's home. */
  readonly local?: readonly (string | undefined)[];
  /** The feed's own stored place. */
  readonly own?: { readonly id: string; readonly source: string; readonly minutes: number };
};

/** A store holding what was read before. */
export function storedFeedPlaces({
  local = [],
  own,
}: StoredFeedPlaces): ReturnType<typeof memoryPlaces> {
  const store = memoryPlaces();
  [A_ACCOUNT, B_ACCOUNT].forEach(({ key }, index) => {
    const id = local[index];
    if (id !== undefined) {
      store.set(key, 'home', id);
    }
  });
  if (own !== undefined) {
    const at = Date.parse(post(own.id, own.minutes).created_at);
    store.setFeed('f1', { id: own.id, accountKey: A_ACCOUNT.key, source: own.source, at });
  }
  return store;
}

/** A button delivering post 30 to A's home, as the stream would. */
export function Arrive(): JSX.Element {
  const dispatch = useAppDispatch();
  return (
    <button
      onClick={() => {
        const item = {
          kind: 'post',
          status: post('30', 9),
          source: A_HOME,
          accountKey: A_ACCOUNT.key,
          seenBy: [A_ACCOUNT.key],
        } as const;
        dispatch({ type: 'feedLive', windowId: feedWindowId('f1'), items: [item] });
      }}
      type="button"
    >
      arrive
    </button>
  );
}
