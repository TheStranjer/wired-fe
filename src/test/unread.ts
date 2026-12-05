/**
 * Test doubles for the unread notification counts (decision 22): the three
 * endpoints a count can come from over the MSW server, and a session outside
 * React whose dispatches go through the real reducer.
 */
import { HttpResponse, http } from 'msw';

import { accountOn, signedInOn } from './backendSessions';
import { notification } from './fixtures';
import { memoryBackend } from './memoryBackend';
import { server } from './server';
import { type AppState, initialAppState } from '../state/appState';
import { appReducer, type AppAction } from '../state/reducer';
import type { RefreshDeps } from '../state/refreshSession';
import { createPlaceStore } from '../storage/readingPlaces';
import { createStore, type Store } from '../storage/store';

export const ORIGIN = 'https://wired.example';
export const LAIN = accountOn(ORIGIN, 'lain');

/** A request that fails with this status. */
type Failing = { readonly fail: number };

/** What the instance answers; a test may change it between requests. */
type Answers = {
  count: number | Failing;
  markers: Readonly<Record<string, unknown>> | Failing;
  ids: readonly string[] | Failing;
};

/** Which endpoint was asked. */
type Asked = 'count' | 'markers' | 'page';

/** The served instance. */
export type UnreadServer = { readonly answers: Answers; readonly asked: Asked[] };

/** `body` as JSON, or the failure it names. */
function reply(answer: unknown, body: () => object): Response {
  const failing = typeof answer === 'object' && answer !== null && 'fail' in answer;
  return failing
    ? HttpResponse.json({ error: 'no' }, { status: Number(answer.fail) })
    : HttpResponse.json(body());
}

/** A notifications marker at `id`, with Pleroma's count when given. */
export function markerAt(id: string, unread?: number): Record<string, unknown> {
  const marker = { last_read_id: id, version: 1, updated_at: '2026-11-12T21:14:05.000Z' };
  const pleroma = unread === undefined ? {} : { pleroma: { unread_count: unread } };
  return { notifications: { ...marker, ...pleroma } };
}

/** Serve `origin`'s unread count, markers and notifications; the page's limit must be 40. */
export function serveUnread(answers: Partial<Answers> = {}, origin = ORIGIN): UnreadServer {
  const served: UnreadServer = {
    answers: { count: 0, markers: {}, ids: [], ...answers },
    asked: [],
  };
  const { answers: now, asked } = served;
  server.use(
    http.get(`${origin}/api/v2/notifications/unread_count`, () => {
      asked.push('count');
      return reply(now.count, () => ({ count: now.count }));
    }),
    http.get(`${origin}/api/v1/markers`, () => {
      asked.push('markers');
      return reply(now.markers, () => now.markers);
    }),
    http.get(`${origin}/api/v1/notifications`, ({ request }) => {
      asked.push('page');
      const limit = new URL(request.url).searchParams.get('limit');
      const ids = limit !== '40' || 'fail' in now.ids ? [] : now.ids;
      return reply(now.ids, () => ids.map((id) => notification(id, null)));
    }),
  );
  return served;
}

/** A store of its own in memory. */
export function unreadStore(): Store {
  return createStore('unread', memoryBackend());
}

/** A session outside React and what counting needs of it. */
type UnreadSession = {
  readonly session: { state: AppState };
  readonly deps: {
    readonly refresh: RefreshDeps;
    readonly places: ReturnType<typeof createPlaceStore>;
    readonly profiles: Store;
  };
};

/** `lain` signed in on an instance with `capabilities`, outside React. */
export function unreadSession(capabilities: Parameters<typeof signedInOn>[1]): UnreadSession {
  const session = { state: signedInOn(LAIN, capabilities).reduce(appReducer, initialAppState()) };
  const dispatch = (action: AppAction): void => {
    session.state = appReducer(session.state, action);
  };
  const refresh: RefreshDeps = {
    refresher: null,
    dispatch,
    getState: (): AppState => session.state,
  };
  const places = createPlaceStore(unreadStore());
  return { session, deps: { refresh, places, profiles: unreadStore() } };
}
