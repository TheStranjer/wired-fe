/**
 * The trending posts endpoint, `GET /api/v1/trends/statuses`. Wired, Mastodon
 * and Pleroma serve it, and the shared {@link StatusListSchema} normalizes
 * their posts onto one model (decision 7). The list is ranked, not
 * chronological, so it pages by offset, never by post ids (decision 28):
 * wired-be and Mastodon may name the next offset in a `Link` header, and
 * without one it is worked out from the page's size.
 */
import type { Result } from '../../lib/result';
import { ok } from '../../lib/result';
import type { ApiError } from '../errors';
import { type Page, type PageRequest, pageQuery } from '../page';
import type { PageCursor } from '../pagination';
import { type Status, StatusListSchema } from '../schemas/status';
import { type ApiSession, sessionRequestPage } from '../session';

/** How many trending posts a page holds unless the request names a limit. */
const TRENDS_PAGE_SIZE = 20;

/**
 * The cursor of the ranked rows after a page of {@link count} posts that
 * {@link request} asked for, or null when the page came back short of
 * {@link limit}. An offset that is not a number counts as 0.
 */
function nextOffsetCursor(
  request: PageRequest | undefined,
  count: number,
  limit: number,
): PageCursor | null {
  if (count < limit) {
    return null;
  }
  const offset = Number(request?.cursor?.['offset'] ?? '0');
  return { offset: String((Number.isFinite(offset) ? offset : 0) + count) };
}

/** One page of the posts trending on {@link session}'s instance, highest first, paged by offset. */
export async function trendingStatuses(
  session: ApiSession,
  page?: PageRequest,
  signal?: AbortSignal,
): Promise<Result<Page<Status>, ApiError>> {
  const limit = page?.limit ?? TRENDS_PAGE_SIZE;
  const answer = await sessionRequestPage(session, {
    path: '/api/v1/trends/statuses',
    query: { ...pageQuery(page), limit },
    schema: StatusListSchema,
    signal,
  });
  if (!answer.ok) {
    return answer;
  }
  const { items, links } = answer.value;
  const next = links.next ?? nextOffsetCursor(page, items.length, limit);
  return ok({ items, links: { next, prev: null } });
}
