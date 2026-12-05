/**
 * The newest thing each source of a feed has brought, by page or by stream: a
 * feed catches up each source down to its own (decision 21). Pure; each hands
 * back the very same record when nothing changes.
 */

import type { FeedData, FeedHead, FeedHeads, FeedItem } from './feedItem';
import { idOf, sourceKey, timeOf } from './feedMerge';
import type { FeedSourceRef } from './feeds';

/** {@link heads} moved up to whatever in {@link items} is newer. */
export function withHeads(heads: FeedHeads, items: readonly FeedItem[]): FeedHeads {
  const next: Record<string, FeedHead> = { ...heads };
  let moved = false;
  for (const item of items) {
    const key = sourceKey(item.source);
    const time = timeOf(item);
    const known = next[key];
    if (known === undefined || time > known.time) {
      next[key] = { id: idOf(item), time };
      moved = true;
    }
  }
  return moved ? next : heads;
}

/** {@link heads} without those naming {@link id}: a deleted post is no longer there to meet. */
export function withoutHead(heads: FeedHeads, id: string): FeedHeads {
  const kept = Object.entries(heads).filter(([, head]) => head.id !== id);
  return kept.length === Object.keys(heads).length ? heads : Object.fromEntries(kept);
}

/**
 * The newest thing {@link ref} is known to have brought: its head, else (the
 * head was deleted) its newest item in {@link data}; null when it brought nothing.
 */
export function headOf(data: FeedData, ref: FeedSourceRef): FeedHead | null {
  const key = sourceKey(ref);
  const known = data.heads?.[key];
  if (known !== undefined) {
    return known;
  }
  const item = data.items.find((one) => sourceKey(one.source) === key);
  return item === undefined ? null : { id: idOf(item), time: timeOf(item) };
}
