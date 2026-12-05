/**
 * The timelines whose reading place is kept (decision 22), and the local
 * storage of a place, and of a server marker answered "Stay here", as the
 * layers above src/storage see it: src/storage implements it, src/state reads
 * and writes through it.
 */

/** A timeline with a reading place. */
export type PlaceTimeline = 'home' | 'notifications';

/** The places kept in this browser, one per account and timeline. */
export type PlaceStore = {
  /** The stored place, or undefined when none (or an invalid one) is stored. */
  readonly get: (accountKey: string, timeline: PlaceTimeline) => string | undefined;
  readonly set: (accountKey: string, timeline: PlaceTimeline, id: string) => void;
  /** The version of the home marker the reader last answered "Stay here" to. */
  readonly dismissed: (accountKey: string) => number | undefined;
  readonly dismiss: (accountKey: string, version: number) => void;
};
