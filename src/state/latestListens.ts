/**
 * The cache of each author's latest listen (decision 23), a port of Wired
 * Droid's `LatestListens`, keyed by the viewer's session and the author's id on
 * the viewer's server. A found listen stays fresh for 60 s, "no listens" for
 * 10 min and a failure backs off for 5 min; until then asking does nothing. At
 * most {@link MAX_IN_FLIGHT} requests run at once, the rest queue, and asks for
 * a key already queued or running coalesce. A session whose instance turns out
 * not to serve listens is never asked for again. No React and no I/O of its
 * own: the clock and the fetcher are handed in.
 */
import type { ApiError } from '../api/errors';
import type { Page } from '../api/page';
import type { Scrobble } from '../api/schemas/scrobble';
import type { ApiSession } from '../api/session';
import type { Result } from '../lib/result';

/** How long a found listen is fresh, in milliseconds. */
const FOUND_FRESH_MS = 60_000;

/** How long "this author has no listens" is fresh, in milliseconds. */
const EMPTY_FRESH_MS = 10 * 60_000;

/** How long a failed request backs its author off, in milliseconds. */
const FAILURE_BACKOFF_MS = 5 * 60_000;

/** The most requests running at once. */
const MAX_IN_FLIGHT = 4;

/** The clock and the request the cache works with. */
export type ListenDeps = {
  readonly now: () => number;
  /** The author's listens, newest first; only the first item is read. */
  readonly fetch: (
    session: ApiSession,
    authorId: string,
  ) => Promise<Result<Page<Scrobble>, ApiError>>;
};

/** One wish to know an author's latest listen. */
export type ListenAsk = {
  readonly session: ApiSession;
  readonly authorId: string;
  /** Whether a request that had to queue may still be sent. */
  readonly allowed: () => boolean;
  /** Told of a failure; true means the instance has no listens, so the session is done. */
  readonly onFailure: (error: ApiError) => boolean;
};

/** The cache. */
export type LatestListens = {
  /** Fetch the author's latest listen, unless what is known is still fresh. */
  readonly ask: (ask: ListenAsk) => void;
  /** The listen last found for the author, however old; null when none is known. */
  readonly peek: (session: ApiSession, authorId: string) => Scrobble | null;
  /** Call `listener` after every answer, until the returned function is called. */
  readonly subscribe: (listener: () => void) => () => void;
};

type Entry = { readonly listen: Scrobble | null; readonly until: number };

type Job = ListenAsk & { readonly key: string; readonly sessionKey: string };

type State = {
  readonly deps: ListenDeps;
  readonly entries: Map<string, Entry>;
  /** The keys queued or running. */
  readonly pending: Set<string>;
  readonly queue: Job[];
  /** The sessions that never ask again. */
  readonly dead: Set<string>;
  readonly listeners: Set<() => void>;
  /** The keys with a request out. */
  readonly running: Set<string>;
};

function sessionKeyOf(session: ApiSession): string {
  return `${session.origin}\n${session.token ?? ''}`;
}

function keyOf(session: ApiSession, authorId: string): string {
  return `${sessionKeyOf(session)}\n${authorId}`;
}

/** Keep what the answer to `job` said, and for how long. */
function settle(state: State, job: Job, answer: Result<Page<Scrobble>, ApiError>): void {
  const now = state.deps.now();
  if (answer.ok) {
    const listen = answer.value.items[0] ?? null;
    const fresh = listen === null ? EMPTY_FRESH_MS : FOUND_FRESH_MS;
    state.entries.set(job.key, { listen, until: now + fresh });
    return;
  }
  if (job.onFailure(answer.error)) {
    state.dead.add(job.sessionKey);
  }
  const listen = state.entries.get(job.key)?.listen ?? null;
  state.entries.set(job.key, { listen, until: now + FAILURE_BACKOFF_MS });
}

/** Send `job`'s request, then give its slot to the queue. */
async function run(state: State, job: Job): Promise<void> {
  state.running.add(job.key);
  const answer = await state.deps.fetch(job.session, job.authorId);
  state.running.delete(job.key);
  state.pending.delete(job.key);
  settle(state, job, answer);
  for (const listener of state.listeners) {
    listener();
  }
  pump(state);
}

/** Start queued jobs while there is room, dropping those no longer wanted. */
function pump(state: State): void {
  while (state.running.size < MAX_IN_FLIGHT) {
    const job = state.queue.shift();
    if (job === undefined) {
      return;
    }
    if (state.dead.has(job.sessionKey) || !job.allowed()) {
      state.pending.delete(job.key);
    } else {
      void run(state, job);
    }
  }
}

/** Run or queue a request for `ask`, unless nothing needs asking. */
function enqueue(state: State, ask: ListenAsk): void {
  const sessionKey = sessionKeyOf(ask.session);
  const key = keyOf(ask.session, ask.authorId);
  const fresh = (state.entries.get(key)?.until ?? 0) > state.deps.now();
  if (fresh || state.pending.has(key) || state.dead.has(sessionKey)) {
    return;
  }
  state.pending.add(key);
  const job: Job = { ...ask, key, sessionKey };
  if (state.running.size < MAX_IN_FLIGHT) {
    void run(state, job);
  } else {
    state.queue.push(job);
  }
}

/** A new, empty cache over `deps`. */
export function createLatestListens(deps: ListenDeps): LatestListens {
  const state: State = {
    deps,
    entries: new Map(),
    pending: new Set(),
    queue: [],
    dead: new Set(),
    listeners: new Set(),
    running: new Set(),
  };
  return {
    ask: (ask) => {
      enqueue(state, ask);
    },
    peek: (session, authorId) => state.entries.get(keyOf(session, authorId))?.listen ?? null,
    subscribe: (listener) => {
      state.listeners.add(listener);
      return () => {
        state.listeners.delete(listener);
      };
    },
  };
}
