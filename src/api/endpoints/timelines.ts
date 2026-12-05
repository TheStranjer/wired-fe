/**
 * The timeline endpoints: `GET /api/v1/timelines/home`, `.../public` (the
 * local or the federated public timeline) and `.../tag/<tag>`. Wired,
 * Mastodon and Pleroma all serve them, and the shared {@link StatusSchema}
 * normalizes their posts onto one model (decision 7). Each pages with
 * cursors: the request carries {@link pageQuery}'s parameters and the
 * response's `Link` header is wrapped by {@link toPage} into a {@link Page}.
 * `GET /api/v1/bookmarks` answers the same shape, newest bookmark first; the
 * ids in its `Link` header are bookmark ids, so a cursor is only ever one the
 * header gave, never built from a status id.
 */
import type { Result } from '../../lib/result';
import type { ApiError } from '../errors';
import { type Page, type PageRequest, pageQuery } from '../page';
import { type Status, StatusListSchema } from '../schemas/status';
import { type ApiSession, sessionRequestPage } from '../session';
import type { QueryValue } from '../url';

/** What {@link publicTimeline} asks for besides a session: which public
 * timeline, and which page of it. */
type PublicOptions = {
  /** True sends `local: true`; false omits the parameter entirely. */
  readonly local: boolean;
  /** The page to fetch; omitted or undefined asks for the newest one. */
  readonly page?: PageRequest | undefined;
};

/**
 * Fetch one page of statuses from {@link path} and wrap it into a
 * {@link Page}; every failure passes through unchanged. The optional signal
 * rides a rest tuple: four plain parameters would break the 3-parameter
 * limit while callers still pass the four arguments these interfaces fix.
 */
async function getTimeline(
  session: ApiSession,
  path: string,
  ...[query, signal]: [query: Readonly<Record<string, QueryValue>>, signal?: AbortSignal]
): Promise<Result<Page<Status>, ApiError>> {
  return sessionRequestPage(session, { path, query, schema: StatusListSchema, signal });
}

/**
 * One page of {@link session}'s home timeline — the posts of the accounts it
 * follows. {@link page} picks the page; {@link signal} can cancel the
 * request, which answers the `aborted` error.
 */
export async function homeTimeline(
  session: ApiSession,
  page?: PageRequest,
  signal?: AbortSignal,
): Promise<Result<Page<Status>, ApiError>> {
  return getTimeline(session, '/api/v1/timelines/home', pageQuery(page), signal);
}

/**
 * One page of the posts {@link session} bookmarked, newest bookmark first.
 * {@link page} picks the page by a `Link` cursor; {@link signal} can cancel the
 * request, which answers the `aborted` error.
 */
export async function bookmarks(
  session: ApiSession,
  page?: PageRequest,
  signal?: AbortSignal,
): Promise<Result<Page<Status>, ApiError>> {
  return getTimeline(session, '/api/v1/bookmarks', pageQuery(page), signal);
}

/**
 * One page of {@link session}'s public timeline: `options.local` narrows it
 * to the instance's own posts, and without it the timeline federates.
 * {@link signal} can cancel the request, which answers the `aborted` error.
 */
export async function publicTimeline(
  session: ApiSession,
  options: PublicOptions,
  signal?: AbortSignal,
): Promise<Result<Page<Status>, ApiError>> {
  const query: Record<string, QueryValue> = { ...pageQuery(options.page) };
  if (options.local) {
    query['local'] = true;
  }
  return getTimeline(session, '/api/v1/timelines/public', query, signal);
}

/**
 * One page of the hashtag timeline for {@link tag}: a leading `#` is removed
 * and the name is percent-encoded, so `#Lain` and `Lain` both ask for
 * `/api/v1/timelines/tag/Lain`. {@link page} picks the page; {@link signal}
 * can cancel the request, which answers the `aborted` error.
 */
export async function tagTimeline(
  session: ApiSession,
  tag: string,
  ...[page, signal]: [page?: PageRequest, signal?: AbortSignal]
): Promise<Result<Page<Status>, ApiError>> {
  const name = tag.startsWith('#') ? tag.slice(1) : tag;
  return getTimeline(
    session,
    `/api/v1/timelines/tag/${encodeURIComponent(name)}`,
    pageQuery(page),
    signal,
  );
}
