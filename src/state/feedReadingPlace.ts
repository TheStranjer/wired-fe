/**
 * The reading place of a feed as pure decisions (decision 22): which sources
 * keep an account's place, what the entries in view move forward, and where a
 * restore goes. A feed's lines are marked by their keys, which are unique where
 * ids from different servers are not.
 */
import type { AppState } from './appState';
import type { Buffer, LineData } from './buffer';
import { feedLineKey } from './bufferFeed';
import { EMPTY_FEED, type FeedData, type FeedItem } from './feedItem';
import { blockingSources, idOf, sourceKey, timeOf } from './feedMerge';
import { type FeedSourceRef, isFeedSource, sameRef } from './feeds';
import { groupNotifications } from './notificationGroups';
import { MAX_RESTORE_PAGES, type PlaceTarget, type Step } from './readingPlace';
import { accountByKey } from './selectors';
import { compareIds } from '../lib/compareIds';
import type { FeedPlace } from '../lib/placeTimeline';

/** The accounts' places `sources` carry: a signed-in account's `home` and `notifications`. */
export function feedTargets(
  state: AppState,
  sources: readonly FeedSourceRef[],
): readonly PlaceTarget[] {
  return sources.flatMap(({ accountKey, source }): readonly PlaceTarget[] => {
    const carries = source === 'home' || source === 'notifications';
    return carries && accountByKey(state, accountKey) !== null
      ? [{ accountKey, timeline: source }]
      : [];
  });
}

/** What marks a feed's line in the scrollback: its key; null for a client message. */
export function feedEntryMark(line: LineData): string | null {
  return line.kind === 'post' || line.kind === 'notification' ? line.key : null;
}

/** A line of a feed's scrollback with the item it shows. */
type Shown = { readonly mark: string; readonly item: FeedItem };

/** The items on the scrollback, in line order (oldest first). */
function shownEntries(buffer: Buffer): readonly Shown[] {
  // Of two items sharing a key the newest is the one shown, so it is set last.
  const newestLast = (buffer.feed ?? EMPTY_FEED).items.toReversed();
  const items = new Map(newestLast.map((item) => [feedLineKey(item), item] as const));
  return buffer.lines.flatMap(({ key }) => {
    const item = items.get(key);
    return item === undefined ? [] : [{ mark: key, item }];
  });
}

/** What the entries in view move forward. */
type Seen = {
  readonly sources: readonly { readonly target: PlaceTarget; readonly id: string }[];
  /** The feed's own place; null when no entry is in view. */
  readonly feed: FeedPlace | null;
};

/** The feed's own place at `item`. */
function placeAt(item: FeedItem): FeedPlace {
  const { accountKey, source } = item.source;
  return { id: idOf(item), accountKey, source, at: timeOf(item) };
}

/**
 * Each target's bottom-most entry among those `marks` names (top to bottom)
 * that came from its source, and the bottom-most of them all for the feed.
 */
export function seenPlaces(
  buffer: Buffer,
  targets: readonly PlaceTarget[],
  marks: readonly string[],
): Seen {
  const inView = new Set(marks);
  const visible = shownEntries(buffer).filter(({ mark }) => inView.has(mark));
  const sources = targets.flatMap((target) => {
    const ref = { accountKey: target.accountKey, source: target.timeline };
    const seen = visible.findLast(({ item }) => sameRef(item.source, ref));
    return seen === undefined ? [] : [{ target, id: idOf(seen.item) }];
  });
  const bottom = visible.at(-1);
  return { sources, feed: bottom === undefined ? null : placeAt(bottom.item) };
}

/** One place a restore looks for. */
export type Wanted = {
  readonly ref: FeedSourceRef;
  readonly id: string;
  /** Whether a loaded entry of the same source is older than the place. */
  readonly isOlder: (item: FeedItem) => boolean;
};

/** An account's place, as a restore looks for it: ids of one source compare. */
export function wantedSource({ accountKey, timeline }: PlaceTarget, id: string): Wanted {
  const ref = { accountKey, source: timeline };
  return { ref, id, isOlder: (item) => compareIds(idOf(item), id) < 0 };
}

/** The feed's own place, as a restore looks for it; null for a source that is none. */
export function wantedFeed({ id, accountKey, source, at }: FeedPlace): Wanted | null {
  return isFeedSource(source)
    ? { ref: { accountKey, source }, id, isOlder: (item) => timeOf(item) < at }
    : null;
}

/** Whether the place can still turn up: its source brought something, or has older pages. */
function reachable({ items, cursors }: FeedData, { ref }: Wanted): boolean {
  return (
    cursors[sourceKey(ref)]?.exhausted === false || items.some((item) => sameRef(item.source, ref))
  );
}

/** Where the place is among `shown`: its entry, else the newest older one of its source; -1. */
function indexOfPlace(shown: readonly Shown[], { ref, id, isOlder }: Wanted): number {
  const from = ({ item }: Shown): boolean => sameRef(item.source, ref);
  const exact = shown.findIndex((entry) => from(entry) && idOf(entry.item) === id);
  return exact >= 0 ? exact : shown.findLastIndex((entry) => from(entry) && isOlder(entry.item));
}

/** `mark` if it is drawn; when folded into a group, the newest drawn entry older than it. */
function drawnMark(lines: readonly LineData[], mark: string, cards: boolean): string {
  const drawn = (cards ? groupNotifications(lines) : lines).map((item) =>
    feedEntryMark(item.kind === 'group' ? item.newest : item),
  );
  if (drawn.includes(mark)) {
    return mark;
  }
  const at = lines.findIndex((line) => line.key === mark);
  const older = new Set(lines.slice(0, at).map(feedEntryMark));
  return drawn.findLast((one) => one !== null && older.has(one)) ?? mark;
}

/** Whether no further page may be asked for: the feed is read out, or `pages` is the limit. */
function spent({ items, cursors }: FeedData, exhausted: boolean, pages: number): boolean {
  return exhausted || pages >= MAX_RESTORE_PAGES || blockingSources(items, cursors).length === 0;
}

/** How far a restore has got, and how the window draws its lines. */
type Look = { readonly pages: number; readonly cards: boolean };

/**
 * The next step of a feed's restore: once every place that can turn up is
 * listed, the oldest of them in the merged order; else one more page, or give
 * up after {@link MAX_RESTORE_PAGES}.
 */
export function feedRestoreStep(
  buffer: Buffer,
  wanted: readonly Wanted[],
  { pages, cards }: Look,
): Step {
  const feed = buffer.feed ?? EMPTY_FEED;
  const shown = shownEntries(buffer);
  const found = wanted.filter((one) => reachable(feed, one)).map((one) => indexOfPlace(shown, one));
  if (found.length === 0 || shown.length === 0) {
    return { kind: 'stay' };
  }
  // A place not listed yet is -1, which makes the minimum point at no line.
  const oldest = shown[Math.min(...found)];
  if (oldest === undefined) {
    return { kind: spent(feed, buffer.exhausted, pages) ? 'giveUp' : 'older' };
  }
  return { kind: 'found', id: drawnMark(buffer.lines, oldest.mark, cards) };
}
