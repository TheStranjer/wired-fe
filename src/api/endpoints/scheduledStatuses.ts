/**
 * The scheduled post endpoints (decision 24): `GET /api/v1/scheduled_statuses`
 * (paged by its `Link` header), `PUT /api/v1/scheduled_statuses/<id>` moves
 * one to another time and `DELETE` on the same path cancels it. There is no
 * way to change its text.
 */
import * as v from 'valibot';

import { type Result, ok } from '../../lib/result';
import type { ApiError } from '../errors';
import { type PageRequest, pageQuery } from '../page';
import { type ScheduledStatus, ScheduledStatusSchema } from '../schemas/scheduledStatus';
import { type ApiSession, sessionRequestData, sessionRequestPage } from '../session';

/** How many one page asks for, and how many pages are followed at most. */
const PAGE_SIZE = 40;
const MAX_PAGES = 10;

const ListSchema: v.GenericSchema<unknown, readonly ScheduledStatus[]> =
  v.array(ScheduledStatusSchema);

/** The path of one scheduled post. */
function pathOf(id: string): string {
  return `/api/v1/scheduled_statuses/${encodeURIComponent(id)}`;
}

/**
 * Every scheduled post of the account, in the instance's order: the pages are
 * followed to the end, since the list is shown sorted by time as a whole.
 */
export async function listScheduled(
  session: ApiSession,
  signal?: AbortSignal,
): Promise<Result<readonly ScheduledStatus[], ApiError>> {
  const items: ScheduledStatus[] = [];
  let request: PageRequest = { limit: PAGE_SIZE };
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const answer = await sessionRequestPage(session, {
      path: '/api/v1/scheduled_statuses',
      query: pageQuery(request),
      schema: ListSchema,
      signal,
    });
    if (!answer.ok) {
      return answer;
    }
    items.push(...answer.value.items);
    const { next } = answer.value.links;
    if (next === null) {
      break;
    }
    request = { limit: PAGE_SIZE, cursor: next };
  }
  return ok(items);
}

/** Moves scheduled post {@link id} to {@link scheduledAt} (ISO 8601 UTC). */
export async function rescheduleStatus(
  session: ApiSession,
  id: string,
  scheduledAt: string,
): Promise<Result<ScheduledStatus, ApiError>> {
  return sessionRequestData(session, {
    path: pathOf(id),
    method: 'PUT',
    json: { scheduled_at: scheduledAt },
    schema: ScheduledStatusSchema,
  });
}

/** Cancels scheduled post {@link id}; the answer's body carries nothing to keep. */
export async function cancelScheduled(
  session: ApiSession,
  id: string,
): Promise<Result<unknown, ApiError>> {
  return sessionRequestData(session, { path: pathOf(id), method: 'DELETE', schema: v.unknown() });
}
