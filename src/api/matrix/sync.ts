/**
 * `GET /_matrix/client/v3/sync` (client-server API `sync.yaml`): one turn of
 * the long poll. The response is parsed by `SyncResponseSchema`, which keeps
 * every event's raw object and drops a malformed room instead of failing.
 */
import type { PresenceState } from './presence';
import { type MatrixCaller, matrixRequest } from './request';
import type { Result } from '../../lib/result';
import type { ApiError } from '../errors';
import { type SyncResponse, SyncResponseSchema } from '../schemas/matrix/sync';

/** What to ask {@link syncOnce} for. */
export type SyncOptions = {
  /** The `next_batch` of the last response; leave out for an initial sync. */
  readonly since?: string;
  /** How long the homeserver may hold the request when nothing is new, in milliseconds; 0 answers at once. */
  readonly timeoutMs: number;
  /** The id of an uploaded filter (`filterIdFor`). */
  readonly filterId: string;
  /** The presence to set for the user while syncing; the homeserver defaults to `online`. */
  readonly setPresence?: PresenceState;
  /** Whether to send the full state of every room, not only what changed since {@link SyncOptions.since}. */
  readonly fullState?: boolean;
};

/**
 * Runs one `/sync` call. Aborting {@link signal} cancels a pending long poll
 * and yields the `aborted` error.
 */
export async function syncOnce(
  session: MatrixCaller,
  options: SyncOptions,
  signal?: AbortSignal,
): Promise<Result<SyncResponse, ApiError>> {
  return await matrixRequest(session, {
    method: 'GET',
    path: '/v3/sync',
    query: {
      since: options.since,
      timeout: options.timeoutMs,
      filter: options.filterId,
      set_presence: options.setPresence,
      full_state: options.fullState,
    },
    schema: SyncResponseSchema,
    signal,
  });
}
