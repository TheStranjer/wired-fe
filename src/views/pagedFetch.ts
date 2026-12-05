/**
 * One page fetch of the shared page loader (./usePagedBuffer): which list a
 * window pages, how an arrived page is shown, and the fetch that reports one
 * page to the application's reducer. A page cancelled by unmount reports
 * nothing; the loader itself puts the window's load back. A paged window's
 * catch-up (decision 21) is here too, over the same list.
 */

import { fetchSince, gapAction } from './catchUpPages';
import { type ApiError, describeApiError } from '../api/errors';
import type { Page, PageRequest } from '../api/page';
import type { ApiSession } from '../api/session';
import type { Result } from '../lib/result';
import { printAction } from '../state/appState';
import type { BufferAction } from '../state/bufferActions';
import type { Where } from '../state/bufferPosts';
import type { FollowAction } from '../state/followActions';
import type { FollowRequestAction } from '../state/followRequests';
import { loadAction } from '../state/pageActions';
import type { ReactionAccountsAction } from '../state/reactionActions';
import { type RefreshDeps, withFreshToken } from '../state/refreshSession';
import type { Dispatch } from '../state/StateContext';

/** One page of a window's list of `T`, fetched through {@link ApiSession} or cancelled. */
export type FetchPageOf<T> = (
  session: ApiSession,
  page: PageRequest | undefined,
  signal: AbortSignal,
) => Promise<Result<Page<T>, ApiError>>;

/** One window's loader: which list to fetch, how to show it, and page size. */
export type PageLoader<T> = {
  /** Which list arrives as one page: the caller's endpoint, already bound. */
  readonly fetchPage: FetchPageOf<T>;
  /** The action that puts an arrived page on the window's buffer. */
  readonly deliver: (
    items: readonly T[],
    where: Where,
    windowId: string,
  ) => BufferAction | FollowAction | FollowRequestAction | ReactionAccountsAction;
  /** How many items one page asks for. */
  readonly pageSize: number;
  /** For a list not paged by its items' ids: a catch-up reads the newest page only. */
  readonly newestOnly?: boolean;
};

/** What one fetch needs once an account stands behind it. */
export type Ready<T> = {
  readonly dispatch: Dispatch;
  readonly loader: PageLoader<T>;
  readonly refresh: RefreshDeps;
  readonly accountKey: string;
};

/** Which page to fetch and where it lands in the window's scrollback. */
export type PageJob = {
  readonly request: PageRequest;
  readonly where: Where;
  readonly windowId: string;
};

/**
 * Fetch one page and report it: items at the asked end plus the load
 * carrying the next cursor; a failure prints its description and fails the
 * load. A page cancelled by unmount reports nothing at all.
 */
export async function runFetch<T>(
  ready: Ready<T>,
  signal: AbortSignal,
  job: PageJob,
): Promise<void> {
  const outcome = await withFreshToken(
    ready.refresh,
    ready.accountKey,
    async (session) => await ready.loader.fetchPage(session, job.request, signal),
  );
  const { windowId } = job;
  if (signal.aborted) {
    return;
  }
  if (outcome.ok) {
    const { items, links } = outcome.value;
    ready.dispatch(ready.loader.deliver(items, job.where, windowId));
    ready.dispatch(
      loadAction(windowId, 'loaded', { exhausted: links.next === null, olderCursor: links.next }),
    );
    return;
  }
  if (outcome.error.kind === 'aborted') {
    return;
  }
  ready.dispatch(printAction(windowId, 'error', describeApiError(outcome.error)));
  ready.dispatch(loadAction(windowId, 'error'));
}

/** Which window catches up, and the id of the newest item it shows. */
export type CatchUpJob = {
  readonly windowId: string;
  readonly newest: string | null;
};

/**
 * Fetch what is newer than the window's newest item and put it at the bottom,
 * after a gap line when it could not be reached. A failure prints its
 * description and leaves the buffer and its load as they were.
 */
export async function catchUpPage<T extends { readonly id: string }>(
  ready: Ready<T>,
  signal: AbortSignal,
  job: CatchUpJob,
): Promise<void> {
  const { windowId, newest } = job;
  const { dispatch, loader, refresh, accountKey } = ready;
  const found = await fetchSince<T>({
    fetch: async (page) =>
      await withFreshToken(
        refresh,
        accountKey,
        async (session) => await loader.fetchPage(session, page, signal),
      ),
    idOf: (item) => item.id,
    reached: loader.newestOnly === true || newest === null ? null : (item) => item.id === newest,
    limit: loader.pageSize,
  });
  if (signal.aborted) {
    return;
  }
  if (!found.ok) {
    dispatch(printAction(windowId, 'error', describeApiError(found.error)));
    return;
  }
  if (found.value.gap) {
    dispatch(gapAction(windowId));
  }
  dispatch(loader.deliver(found.value.items, 'newer', windowId));
}
