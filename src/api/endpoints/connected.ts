/**
 * Wired's Connected timeline (decision 28):
 * `GET /api/v1/wired/timelines/connected`, a ranked feed whose posts carry the
 * reasons they were picked. Its `Link` header only ever names a `next` page,
 * a cursor into a ranking snapshot; once that snapshot expires the server
 * answers 410 and the caller starts again from the top.
 */
import type { Result } from '../../lib/result';
import type { ApiError } from '../errors';
import { type Page, type PageRequest, pageQuery } from '../page';
import { type Status, StatusListSchema } from '../schemas/status';
import { type ApiSession, sessionRequestPage } from '../session';

/** One page of {@link session}'s Connected timeline, ranked best first. */
export async function connectedTimeline(
  session: ApiSession,
  page?: PageRequest,
  signal?: AbortSignal,
): Promise<Result<Page<Status>, ApiError>> {
  return sessionRequestPage(session, {
    path: '/api/v1/wired/timelines/connected',
    query: pageQuery(page),
    schema: StatusListSchema,
    signal,
  });
}

/** Whether {@link error} is the 410 that says the ranking snapshot behind a `page` cursor expired. */
export function isSnapshotExpired(error: ApiError): boolean {
  return error.kind === 'http' && error.status === 410;
}
