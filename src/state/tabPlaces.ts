/**
 * The reading places this tab holds (decision 22): stored locally and only
 * ever moved forward, along with how far the tab itself has seen. A
 * notifications place that moves is told to whoever counts the unread.
 */
import { newerPlace, type PlaceTarget } from './readingPlace';
import { compareIds } from '../lib/compareIds';
import type { PlaceStore } from '../lib/placeTimeline';

/** How far a notifications place has got: stored here, or held by the server. */
export type PlaceReach = 'local' | 'server';

/** Told when an account's notifications place advances. */
export type PlaceListener = (accountKey: string, reach: PlaceReach) => void;

/** The places over the local store, with what this tab itself has seen. */
export type TabPlaces = {
  /** Take `id`, which the server already holds, as the place. */
  readonly adopt: (target: PlaceTarget, id: string) => void;
  /** As far as this tab has read or adopted, else the stored place. */
  readonly current: (target: PlaceTarget) => string | undefined;
  /** Remember that this tab is at `id`, never moving back. */
  readonly see: (target: PlaceTarget, id: string | undefined) => void;
  /** Store `id` unless an older one; whether it is not older than the stored place. */
  readonly keep: (target: PlaceTarget, id: string) => boolean;
};

/** The tab's places over `store`; `tell` hears the notifications places move. */
export function tabPlaces(store: PlaceStore, tell: PlaceListener): TabPlaces {
  const seen = new Map<string, string>();
  const keyOf = ({ accountKey, timeline }: PlaceTarget): string => `${timeline}:${accountKey}`;
  const see: TabPlaces['see'] = (target, id) => {
    const newest = newerPlace(seen.get(keyOf(target)), id);
    if (newest !== undefined) {
      seen.set(keyOf(target), newest);
    }
  };
  const keep: TabPlaces['keep'] = (target, id) => {
    const { accountKey, timeline } = target;
    see(target, id);
    const stored = store.get(accountKey, timeline);
    if (stored !== undefined && compareIds(id, stored) < 0) {
      return false;
    }
    if (id !== stored) {
      store.set(accountKey, timeline, id);
      if (timeline === 'notifications') {
        tell(accountKey, 'local');
      }
    }
    return true;
  };
  return {
    see,
    keep,
    adopt: (target, id) => {
      const { accountKey, timeline } = target;
      const before = store.get(accountKey, timeline);
      keep(target, id);
      // The server holds an adopted place, so its own counts have moved too.
      if (timeline === 'notifications' && store.get(accountKey, timeline) !== before) {
        tell(accountKey, 'server');
      }
    },
    current: (target) => seen.get(keyOf(target)) ?? store.get(target.accountKey, target.timeline),
  };
}
