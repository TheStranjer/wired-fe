/**
 * The reading places kept in this browser (decision 22): one entry id per
 * account (its key is origin plus account id) and timeline, one place per feed
 * id, and per account the version of the home marker the reader chose to stay
 * behind, in the `places` namespace of ./store, validated on the way out.
 */
import * as v from 'valibot';

import { createStore, type Store } from './store';
import type { PlaceStore, PlaceTimeline } from '../lib/placeTimeline';

/** A stored place: a non-empty entry id. */
const PlaceSchema = v.pipe(v.string(), v.nonEmpty());

/** A stored feed place. */
const FeedPlaceSchema = v.object({
  id: PlaceSchema,
  accountKey: v.string(),
  source: v.string(),
  at: v.number(),
});

/** A stored marker version: a whole number, not negative. */
const VersionSchema = v.pipe(v.number(), v.integer(), v.minValue(0));

/** The key of one account's place in one timeline. */
function keyOf(accountKey: string, timeline: PlaceTimeline): string {
  return `${timeline}:${accountKey}`;
}

/** The key of one account's dismissed home marker version. */
function dismissedKeyOf(accountKey: string): string {
  return `dismissed:${accountKey}`;
}

/** The places over {@link store}; `localStorage` unless a test says otherwise. */
export function createPlaceStore(store: Store = createStore('places')): PlaceStore {
  return {
    get: (accountKey, timeline) => store.get(keyOf(accountKey, timeline), PlaceSchema),
    set: (accountKey, timeline, id) => {
      store.set(keyOf(accountKey, timeline), id);
    },
    getFeed: (feedId) => store.get(`feed:${feedId}`, FeedPlaceSchema),
    setFeed: (feedId, place) => {
      store.set(`feed:${feedId}`, place);
    },
    dismissed: (accountKey) => store.get(dismissedKeyOf(accountKey), VersionSchema),
    dismiss: (accountKey, version) => {
      store.set(dismissedKeyOf(accountKey), version);
    },
  };
}
