/**
 * The reading places kept in this browser (decision 22): one entry id per
 * account (its key is origin plus account id) and timeline, in the `places`
 * namespace of ./store, validated on the way out.
 */
import * as v from 'valibot';

import { createStore, type Store } from './store';
import type { PlaceStore, PlaceTimeline } from '../lib/placeTimeline';

/** A stored place: a non-empty entry id. */
const PlaceSchema = v.pipe(v.string(), v.nonEmpty());

/** The key of one account's place in one timeline. */
function keyOf(accountKey: string, timeline: PlaceTimeline): string {
  return `${timeline}:${accountKey}`;
}

/** The places over {@link store}; `localStorage` unless a test says otherwise. */
export function createPlaceStore(store: Store = createStore('places')): PlaceStore {
  return {
    get: (accountKey, timeline) => store.get(keyOf(accountKey, timeline), PlaceSchema),
    set: (accountKey, timeline, id) => {
      store.set(keyOf(accountKey, timeline), id);
    },
  };
}
