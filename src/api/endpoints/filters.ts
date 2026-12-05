/**
 * The v1 filter list: `GET /api/v1/filters`, one unpaginated array of the
 * signed-in account's keyword filters. Wired, Mastodon, Pleroma and Akkoma all
 * serve it; matching them is the client's job (decision 15).
 */

import type { Result } from '../../lib/result';
import type { ApiError } from '../errors';
import { type FilterV1, FilterV1ListSchema } from '../schemas/filter';
import { type ApiSession, sessionRequestData } from '../session';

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
