/**
 * The v1 filter endpoints: `GET /api/v1/filters` (one unpaginated array of the
 * signed-in account's keyword filters), `POST` on the same path to add one,
 * and `PUT` and `DELETE /api/v1/filters/<id>`. Wired, Mastodon, Pleroma and
 * Akkoma all serve them; matching is the client's job (decision 15).
 */

import type { Result } from '../../lib/result';
import type { ApiError } from '../errors';
import { NothingSchema } from '../response';
import {
  type FilterContext,
  type FilterV1,
  FilterV1ListSchema,
  FilterV1Schema,
} from '../schemas/filter';
import { type ApiSession, sessionRequestData } from '../session';

/** The JSON body of a create or an update. */
export type FilterInput = {
  readonly phrase: string;
  /** At least one. */
  readonly context: readonly FilterContext[];
  /** Drop instead of hide; Mastodon allows it for home and notifications only. */
  readonly irreversible?: boolean;
  readonly whole_word?: boolean;
  /** Seconds from now; null never expires; absent leaves an update's expiry alone. */
  readonly expires_in?: number | null;
};

/** The path of one filter. */
function pathOf(id: string): string {
  return `/api/v1/filters/${encodeURIComponent(id)}`;
}

/**
 * Lists the filters of {@link session}'s account. {@link signal} can cancel the
 * request, which answers the `aborted` error.
 */
export async function listFilters(
  session: ApiSession,
  signal?: AbortSignal,
): Promise<Result<readonly FilterV1[], ApiError>> {
  return sessionRequestData(session, {
    path: '/api/v1/filters',
    schema: FilterV1ListSchema,
    signal,
  });
}

/** Adds a filter; a 422 answers the instance's message. */
export async function createFilter(
  session: ApiSession,
  input: FilterInput,
): Promise<Result<FilterV1, ApiError>> {
  return sessionRequestData(session, {
    path: '/api/v1/filters',
    method: 'POST',
    json: input,
    schema: FilterV1Schema,
  });
}

/** Changes filter {@link id}; a 422 answers the instance's message. */
export async function updateFilter(
  session: ApiSession,
  id: string,
  input: FilterInput,
): Promise<Result<FilterV1, ApiError>> {
  return sessionRequestData(session, {
    path: pathOf(id),
    method: 'PUT',
    json: input,
    schema: FilterV1Schema,
  });
}

/** Removes filter {@link id}; the answer's body carries nothing to keep. */
export async function deleteFilter(
  session: ApiSession,
  id: string,
): Promise<Result<null, ApiError>> {
  return sessionRequestData(session, { path: pathOf(id), method: 'DELETE', schema: NothingSchema });
}
