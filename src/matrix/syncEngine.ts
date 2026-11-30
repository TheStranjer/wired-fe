/**
 * The Matrix sync loop of one account (WFE-362, docs/MATRIX.md section 2.8).
 * {@link startSync} long-polls `/sync` with the account's session: the first
 * request has no `since` and a 0 timeout, each later one continues from the
 * last `next_batch` with a 30 s timeout. Every response goes to the account's
 * Olm machine first (WFE-383; awaited, so the next response waits for it), its
 * encrypted events are decrypted (WFE-389), then it goes to the listeners of `./syncEvents`, then to the app reducer as one
 * `matrixSynced` action.
 * A failed request waits 1, 2, 4, 8 and then 16 s (more when a 429 asks for it)
 * and the wait starts over after a success. An `M_UNKNOWN_TOKEN` that reaches
 * the loop is the session's verdict that the account expired (it has already
 * tried the refresh token), so the loop stops. `since` lives in memory only: a
 * reload starts with an initial sync. When the caller supplies `presence`, each
 * request carries its answer as `set_presence` (WFE-378).
 */
import { mentionActions } from './mentionNotifications';
import type { MatrixSession } from './session';
import { isExpired, sleep, waitAfter } from './syncBackoff';
import { publishSync } from './syncEvents';
import type { ApiError } from '../api/errors';
import { filterIdFor } from '../api/matrix/filterId';
import type { PresenceState } from '../api/matrix/presence';
import { type SyncOptions, syncOnce } from '../api/matrix/sync';
import type { SyncResponse } from '../api/schemas/matrix/sync';
import type { Result } from '../lib/result';
import { syncActions } from '../state/matrixSyncPrint';
import type { MatrixRoom } from '../state/matrixSyncRoom';
import type { AppAction } from '../state/reducer';
import { createSessionStore } from '../storage/store';

/** How long the homeserver may hold a request when nothing is new. */
const LONG_POLL_MS = 30000;

/** What the loop sends requests with; tests hand in fakes. */
export type SyncDeps = {
  /** One `/sync` call. */
  readonly syncOnce: (
    session: MatrixSession,
    options: SyncOptions,
    signal: AbortSignal,
  ) => Promise<Result<SyncResponse, ApiError>>;
  /** The id of the account's uploaded sync filter. */
  readonly filterIdFor: (
    session: MatrixSession,
    signal: AbortSignal,
  ) => Promise<Result<string, ApiError>>;
  /** The presence to send as `set_presence` with the next request; left out, the server's default applies. */
  readonly presence?: () => PresenceState;
  /**
   * The account's joined rooms as the app state holds them now, which the
   * mention step reads for names and members (WFE-381); none known when absent.
   */
  readonly rooms?: () => ReadonlyMap<string, MatrixRoom>;
  /** Feeds a response's encryption sections to the account's Olm machine (WFE-383); it must not reject. Defaults to feeding nothing. */
  readonly receive: (accountKey: string, response: SyncResponse) => Promise<void>;
  /** The response with its encrypted timeline events decrypted (WFE-389), once the machine has its room keys; it must not reject. Defaults to the response as it is. */
  readonly decrypt: (accountKey: string, response: SyncResponse) => Promise<SyncResponse>;
};

/** The real calls: `/sync`, and the filter id kept in the tab's session storage. */
const DEFAULT_DEPS: SyncDeps = {
  syncOnce,
  filterIdFor: async (session, signal) =>
    await filterIdFor(session, createSessionStore('matrix'), signal),
  receive: async () => {
    await Promise.resolve();
  },
  decrypt: async (_accountKey, response) => await Promise.resolve(response),
};

/** What the loop remembers between requests. */
type LoopState = {
  /** The `next_batch` of the last response; undefined until the first one. */
  readonly since: string | undefined;
  /** The uploaded filter's id; undefined until it is known. */
  readonly filterId: string | undefined;
  /** How many requests in a row failed. */
  readonly failures: number;
};

/** What one run of the loop needs. */
type Run = {
  readonly session: MatrixSession;
  readonly dispatch: (action: AppAction) => void;
  readonly deps: SyncDeps;
  readonly signal: AbortSignal;
};

/** The options of the next request: the first one is an initial sync that does not wait. */
function optionsFor(
  since: string | undefined,
  filterId: string,
  setPresence: PresenceState | undefined,
): SyncOptions {
  return {
    ...(since === undefined ? { timeoutMs: 0 } : { since, timeoutMs: LONG_POLL_MS }),
    filterId,
    ...(setPresence === undefined ? {} : { setPresence }),
  };
}

/** What one request found out: the filter id it used, and the `/sync` result (or why there was none). */
type Answer = {
  readonly filterId: string | undefined;
  readonly result: Result<SyncResponse, ApiError>;
};

/** One request: the filter id first when it is not known yet, then `/sync`. */
async function request(run: Run, state: LoopState): Promise<Answer> {
  let { filterId } = state;
  if (filterId === undefined) {
    const filter = await run.deps.filterIdFor(run.session, run.signal);
    if (!filter.ok) {
      return { filterId, result: filter };
    }
    filterId = filter.value;
  }
  const options = optionsFor(state.since, filterId, run.deps.presence?.());
  return { filterId, result: await run.deps.syncOnce(run.session, options, run.signal) };
}

/** Takes a response in: the listeners first, then the reducer, then the notifications its messages make; the Olm machine has already had it. */
function accept(run: Run, response: SyncResponse): void {
  publishSync(run.session.accountKey, response);
  const rooms = run.deps.rooms?.() ?? new Map<string, MatrixRoom>();
  const mentions = mentionActions(run.session, rooms, response);
  for (const action of [...syncActions(run.session.accountKey, response), ...mentions]) {
    run.dispatch(action);
  }
}

/** Takes a failure in: the state after waiting, or null when the loop ends. */
async function fail(run: Run, state: LoopState, error: ApiError): Promise<LoopState | null> {
  if (isExpired(error)) {
    return null;
  }
  const failures = state.failures + 1;
  await sleep(waitAfter(failures, error), run.signal);
  return { ...state, failures };
}

/** Whether the loop was stopped; read afresh, since a stop can come during an await. */
function stopped(run: Run): boolean {
  return run.signal.aborted;
}

/** One turn of the loop: the state for the next one, or null when the loop ends. */
async function turn(run: Run, state: LoopState): Promise<LoopState | null> {
  const { filterId, result } = await request(run, state);
  if (run.signal.aborted) {
    return null;
  }
  if (!result.ok) {
    return await fail(run, { ...state, filterId }, result.error);
  }
  await run.deps.receive(run.session.accountKey, result.value);
  const response = await run.deps.decrypt(run.session.accountKey, result.value);
  if (stopped(run)) {
    return null;
  }
  accept(run, response);
  return { since: result.value.next_batch, filterId, failures: 0 };
}

/** Runs {@link turn} until the loop ends. */
async function loop(run: Run): Promise<void> {
  let state: LoopState | null = { since: undefined, filterId: undefined, failures: 0 };
  while (state !== null && !run.signal.aborted) {
    state = await turn(run, state);
  }
}

/**
 * Starts the sync loop of {@link session}'s account, dispatching what it
 * learns to {@link dispatch}. The returned function stops the loop and aborts
 * the request in flight; calling it again does nothing. The loop also stops by
 * itself when the session expires. {@link given} replaces any of the real calls.
 */
export function startSync(
  session: MatrixSession,
  dispatch: (action: AppAction) => void,
  given: Partial<SyncDeps> = {},
): () => void {
  const controller = new AbortController();
  void loop({ session, dispatch, deps: { ...DEFAULT_DEPS, ...given }, signal: controller.signal });
  return () => {
    controller.abort();
  };
}
