/**
 * The catch-up of a feed window (decision 21): every source reads down to the
 * newest thing it has brought, as its own account, and what arrives is merged
 * into the feed the way a streamed item is. A source that fails prints its one
 * line and the others still merge; one that hit the page cap leaves a gap line
 * before its newer block. A source that brought nothing yet takes one page,
 * and so does `bookmarks`, which is neither ordered nor paged by post.
 */

import { FEED_PAGE_SIZE, type FeedJob, reportFailures } from './feedLoad';
import { fetchSourcePage } from './fetchSource';
import type { ApiError } from '../../api/errors';
import type { Result } from '../../lib/result';
import { headOf } from '../../state/feedHeads';
import type { FeedData, FeedHead, FeedItem } from '../../state/feedItem';
import { idOf, timeOf } from '../../state/feedMerge';
import type { FeedSourceRef } from '../../state/feeds';
import { withFreshToken } from '../../state/refreshSession';
import { type Caught, fetchSince, gapAction } from '../../views/catchUpPages';

/** What catching one source up came to. */
type Outcome = {
  readonly ref: FeedSourceRef;
  readonly result: Result<Caught<FeedItem>, ApiError>;
};

/**
 * Where {@link ref} stands at {@link head}. A conversation list shows only each
 * thread's last word, so its head may be gone: anything older meets it too.
 */
function reachedBy(ref: FeedSourceRef, head: FeedHead): (item: FeedItem) => boolean {
  return (item) => idOf(item) === head.id || (ref.source === 'dms' && timeOf(item) < head.time);
}

/** Read one source down to its newest item. */
async function askNewer(job: FeedJob, ref: FeedSourceRef, data: FeedData): Promise<Outcome> {
  const head = headOf(data, ref);
  const { signal } = job;
  const result = await fetchSince<FeedItem>({
    fetch: async (page) =>
      await withFreshToken(
        job.refresh,
        ref.accountKey,
        async (session) => await fetchSourcePage(ref, { session, page, signal }),
      ),
    idOf,
    reached: head === null || ref.source === 'bookmarks' ? null : reachedBy(ref, head),
    limit: FEED_PAGE_SIZE,
  });
  return { ref, result };
}

/** Catch {@link sources} up and merge what they bring; a closed window hears nothing. */
export async function runFeedCatchUp(
  job: FeedJob,
  sources: readonly FeedSourceRef[],
): Promise<void> {
  const before = job.read();
  const outcomes = await Promise.all(sources.map(async (ref) => await askNewer(job, ref, before)));
  if (job.signal.aborted) {
    return;
  }
  const caught = outcomes.flatMap(({ result }) => (result.ok ? [result.value] : []));
  // The gap lines go in first: the merge then moves each before its block.
  for (const { items } of caught.filter(({ gap }) => gap)) {
    job.dispatch(gapAction(job.windowId, Math.min(...items.map(timeOf))));
  }
  const items = caught.flatMap((one) => one.items);
  job.dispatch({ type: 'feedLive', windowId: job.windowId, items });
  reportFailures(job, outcomes);
}
