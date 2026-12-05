/**
 * The timelines whose reading place is kept (decision 22), and the local
 * storage of a place, of a feed's own place and of a server marker answered
 * "Stay here", as the layers above src/storage see it: src/storage implements
 * it, src/state reads and writes through it.
 */

/** A timeline with a reading place. */
export type PlaceTimeline = 'home' | 'notifications';

/** A feed's own place: the entry, the source it came from and its moment (ms). */
export type FeedPlace = {
  readonly id: string;
  readonly accountKey: string;
  readonly source: string;
  readonly at: number;
};

/** The places kept in this browser, one per account and timeline, and one per feed. */
export type PlaceStore = {
  /** The stored place, or undefined when none (or an invalid one) is stored. */
  readonly get: (accountKey: string, timeline: PlaceTimeline) => string | undefined;
  readonly set: (accountKey: string, timeline: PlaceTimeline, id: string) => void;
  /** The feed's stored place, or undefined when none (or an invalid one) is stored. */
  readonly getFeed: (feedId: string) => FeedPlace | undefined;
  readonly setFeed: (feedId: string, place: FeedPlace) => void;
  /** The version of the home marker the reader last answered "Stay here" to. */
  readonly dismissed: (accountKey: string) => number | undefined;
  readonly dismiss: (accountKey: string, version: number) => void;
};
