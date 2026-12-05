/**
 * The React side of the latest-listen cache (decision 23, ../state/latestListens):
 * one provider holds the cache for the app, and {@link useLatestListen} asks it
 * for an author whenever a card of theirs renders. Without a provider nothing
 * is asked and nothing is shown.
 */
import { createContext, use, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { JSX, ReactNode } from 'react';

import { dropScrobblesIfUnsupported } from './dropScrobbles';
import { listScrobbles } from '../api/endpoints/scrobbles';
import type { Scrobble } from '../api/schemas/scrobble';
import type { ApiSession } from '../api/session';
import type { ProfileStorage } from '../capabilities/profileCache';
import { createLatestListens, type ListenDeps } from '../state/latestListens';
import { listenSession } from '../state/listenSession';
import { useRefreshDeps } from '../state/RefreshContext';
import { useAppState } from '../state/StateContext';

/** The cache's real clock and request: one listen, the newest. */
const DEPS: ListenDeps = {
  now: () => Date.now(),
  fetch: async (session, authorId) => await listScrobbles(session, authorId, { limit: 1 }),
};

/** What a card needs of the cache. */
type Listens = {
  readonly ask: (accountKey: string | null, session: ApiSession, authorId: string) => void;
  readonly peek: (session: ApiSession, authorId: string) => Scrobble | null;
  readonly subscribe: (listener: () => void) => () => void;
};

const ListensContext = createContext<Listens | null>(null);

/** Stands in for the cache's subscription where there is no provider. */
function unsubscribed(): () => void {
  return () => undefined;
}

/**
 * Hold one cache in front of `children`. `storage` is the profile cache a 404
 * clears and must keep its identity between renders; `deps` replaces the clock
 * and the request.
 */
export function LatestListensProvider(props: {
  readonly storage: ProfileStorage;
  readonly deps?: ListenDeps;
  readonly children: ReactNode;
}): JSX.Element {
  const { storage, deps = DEPS, children } = props;
  const app = useRefreshDeps();
  const [cache] = useState(() => createLatestListens(deps));
  const listens = useMemo<Listens>(
    () => ({
      ask: (accountKey, session, authorId) => {
        cache.ask({
          session,
          authorId,
          allowed: () => listenSession(app.getState(), accountKey) !== null,
          onFailure: (error) => dropScrobblesIfUnsupported({ app, storage }, session.origin, error),
        });
      },
      peek: cache.peek,
      subscribe: cache.subscribe,
    }),
    [app, storage, cache],
  );
  return <ListensContext value={listens}>{children}</ListensContext>;
}

/**
 * The latest listen of `authorId` as `accountKey` sees it; null when none is
 * known or none may be asked for. Every render of the caller asks again, which
 * costs nothing while the cached answer is fresh.
 */
export function useLatestListen(accountKey: string | null, authorId: string): Scrobble | null {
  const listens = use(ListensContext);
  const session = listenSession(useAppState(), accountKey);
  useEffect(() => {
    if (session !== null) {
      listens?.ask(accountKey, session, authorId);
    }
  });
  return useSyncExternalStore(listens?.subscribe ?? unsubscribed, () =>
    session === null ? null : (listens?.peek(session, authorId) ?? null),
  );
}
