/**
 * The reading places of one browser session (decision 22): a place only moves
 * forward, is stored locally at once and queued for the server
 * (./placeOutbox), and each window is restored once.
 */
import { readMarkers } from './placeMarkers';
import { createPlaceOutbox, type OutboxDeps } from './placeOutbox';
import { keepsMarker, newerPlace, type PlaceTarget } from './readingPlace';
import { compareIds } from '../lib/compareIds';
import type { FeedPlace, PlaceStore } from '../lib/placeTimeline';

/** What the keeper needs: local storage on top of what the server writes need. */
type KeeperDeps = OutboxDeps & { readonly store: PlaceStore };

/** The session's reading places. */
export type PlaceKeeper = {
  /** The reader has seen up to entry `id`; an older id than the stored one is ignored. */
  readonly advance: (target: PlaceTarget, id: string) => void;
  /** The place to restore: the newer of the server's marker and the local one. */
  readonly read: (target: PlaceTarget) => Promise<string | undefined>;
  /** The reader has seen up to `place` in the feed; an older moment than the stored one is ignored. */
  readonly advanceFeed: (feedId: string, place: FeedPlace) => void;
  /** The feed's own place, kept in this browser only. */
  readonly readFeed: (feedId: string) => FeedPlace | undefined;
  readonly isRestored: (windowId: string) => boolean;
  readonly markRestored: (windowId: string) => void;
  /** The page is being left: write to the server now. */
  readonly leave: () => void;
  readonly stop: () => void;
};

/** A keeper that has restored no window yet. */
export function createPlaceKeeper(deps: KeeperDeps): PlaceKeeper {
  const { store } = deps;
  const outbox = createPlaceOutbox(deps);
  const restored = new Set<string>();
  return {
    advance: (target, id) => {
      const { accountKey, timeline } = target;
      const stored = store.get(accountKey, timeline);
      if (stored !== undefined && compareIds(id, stored) < 0) {
        return;
      }
      if (id !== stored) {
        store.set(accountKey, timeline, id);
      }
      outbox.queue(target, id);
    },
    read: async (target) => {
      const { accountKey, timeline } = target;
      const server = keepsMarker(deps.refresh.getState(), target)
        ? await readMarkers(deps, accountKey, [timeline])
        : null;
      outbox.learn(accountKey, server ?? {});
      return newerPlace(server?.[timeline], store.get(accountKey, timeline));
    },
    advanceFeed: (feedId, place) => {
      const stored = store.getFeed(feedId);
      if (stored === undefined || place.at >= stored.at) {
        store.setFeed(feedId, place);
      }
    },
    readFeed: store.getFeed,
    isRestored: (windowId) => restored.has(windowId),
    markRestored: (windowId) => {
      restored.add(windowId);
    },
    leave: outbox.leave,
    stop: outbox.stop,
  };
}
