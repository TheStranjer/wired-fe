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
import { NothingSchema } from '../response';
import { type Status, StatusListSchema } from '../schemas/status';
import { type ApiSession, sessionRequestData, sessionRequestPage } from '../session';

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

/** Tells the Connected ranking to show {@link session}'s reader fewer posts like {@link statusId}. */
export async function showLess(
  session: ApiSession,
  statusId: string,
): Promise<Result<null, ApiError>> {
  return sessionRequestData(session, {
    path: '/api/v1/wired/timelines/connected/show_less',
    method: 'POST',
    json: { status_id: statusId },
    schema: NothingSchema,
  });
}

/** Whether {@link error} is the 410 that says the ranking snapshot behind a `page` cursor expired. */
export function isSnapshotExpired(error: ApiError): boolean {
  return error.kind === 'http' && error.status === 410;
}
