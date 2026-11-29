/**
 * `POST` and `GET /_matrix/client/v3/user/{userId}/filter` (client-server API
 * `filter.yaml`): the filter a sync request names by id, and the one WiredFE
 * uses. Uploading it once keeps every `/sync` URL small and turns on lazy
 * loading of members (only the members needed to render the timeline are sent).
 */
import * as v from 'valibot';

import { joinPath } from './path';
import { type MatrixCaller, matrixRequest } from './request';
import type { Result } from '../../lib/result';
import type { ApiError } from '../errors';

/** A session that knows whose account it is, for the endpoints with the user id in the path. */
export type MatrixUserSession = MatrixCaller & {
  /** The account's Matrix user id (`@alice:example.org`). */
  readonly userId: string;
};

/** A filter definition (`Filter` in `filter.yaml`), as the JSON object the homeserver stores. */
export type MatrixFilter = Readonly<Record<string, unknown>>;

/** The `RoomEventFilter` of the timeline: lazy loading of members. `/sync` and `/messages` both send it. */
export const WIRED_TIMELINE_FILTER: MatrixFilter = { lazy_load_members: true };

/** The filter every WiredFE sync loop uploads: a short timeline, lazy members, no left rooms. */
export const WIRED_SYNC_FILTER: MatrixFilter = {
  room: {
    timeline: { limit: 30, ...WIRED_TIMELINE_FILTER },
    state: { lazy_load_members: true },
    include_leave: false,
  },
};

/** The wire answer of an upload, mapped onto the filter id itself. */
const FilterIdSchema: v.GenericSchema<unknown, string> = v.pipe(
  v.object({ filter_id: v.string() }),
  v.transform((body) => body.filter_id),
);

/** Uploads {@link filter} and returns the id the homeserver gave it. */
export async function uploadFilter(
  session: MatrixUserSession,
  filter: MatrixFilter,
  signal?: AbortSignal,
): Promise<Result<string, ApiError>> {
  return await matrixRequest(session, {
    method: 'POST',
    path: joinPath('v3', 'user', session.userId, 'filter'),
    body: filter,
    schema: FilterIdSchema,
    signal,
  });
}

/** Downloads the filter stored under {@link filterId}; an unknown id is the `M_NOT_FOUND` error. */
export async function getFilter(
  session: MatrixUserSession,
  filterId: string,
  signal?: AbortSignal,
): Promise<Result<MatrixFilter, ApiError>> {
  return await matrixRequest(session, {
    method: 'GET',
    path: joinPath('v3', 'user', session.userId, 'filter', filterId),
    schema: v.record(v.string(), v.unknown()),
    signal,
  });
}
