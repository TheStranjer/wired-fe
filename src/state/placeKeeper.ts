/**
 * The reading places of one browser session (decision 22): a place only moves
 * forward, is stored locally at once and queued for the server
 * (./placeOutbox), and each window is restored once. The tab also remembers
 * how far it has read itself, and which server markers it already knows of.
 */
import { placesOf, readMarkers } from './placeMarkers';
import { createPlaceOutbox, type OutboxDeps, type PlaceOutbox } from './placeOutbox';
import { keepsMarker, newerPlace, type PlaceTarget } from './readingPlace';
import type { Markers } from '../api/schemas/marker';
import { compareIds } from '../lib/compareIds';
import type { PlaceStore, PlaceTimeline } from '../lib/placeTimeline';

/** What the keeper needs: local storage on top of what the server writes need. */
type KeeperDeps = OutboxDeps & { readonly store: PlaceStore };

/** The session's reading places. */
export type PlaceKeeper = {
  /** The reader has seen up to entry `id`; an older id than the stored one is ignored. */
  readonly advance: (target: PlaceTarget, id: string) => void;
  /** Take `id`, which the server already holds, as the place; nothing is written back. */
  readonly adopt: (target: PlaceTarget, id: string) => void;
  /** This tab's place: as far as it has read or adopted, else the stored one. */
  readonly current: (target: PlaceTarget) => string | undefined;
  /** The place to restore: the newer of the server's marker and the local one. */
  readonly read: (target: PlaceTarget) => Promise<string | undefined>;
  /** The server's markers now; null when they could not be read. */
  readonly markers: (
    accountKey: string,
    timelines: readonly PlaceTimeline[],
  ) => Promise<Markers | null>;
  /** Whether this tab wrote, or the reader dismissed, home marker `version`. */
  readonly knowsVersion: (accountKey: string, version: number) => boolean;
  /** The reader chose to stay behind home marker `version`. */
  readonly dismiss: (accountKey: string, version: number) => void;
  readonly isRestored: (windowId: string) => boolean;
  readonly markRestored: (windowId: string) => void;
  /** The page is being left: write to the server now. */
  readonly leave: () => void;
  readonly stop: () => void;
};

/** The places over the local store, with what this tab itself has seen. */
type TabPlaces = Pick<PlaceKeeper, 'adopt' | 'current'> & {
  /** Remember that this tab is at `id`, never moving back. */
  readonly see: (target: PlaceTarget, id: string | undefined) => void;
  /** Store `id` unless an older one; whether it is not older than the stored place. */
  readonly keep: (target: PlaceTarget, id: string) => boolean;
};

/** The tab's places over `store`. */
function tabPlaces(store: PlaceStore): TabPlaces {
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
    }
    return true;
  };
  return {
    see,
    keep,
    adopt: (target, id) => {
      keep(target, id);
    },
    current: (target) => seen.get(keyOf(target)) ?? store.get(target.accountKey, target.timeline),
  };
}

/** The marker versions this tab knows of: those it wrote and those dismissed. */
function knownVersions(
  store: PlaceStore,
  outbox: PlaceOutbox,
): Pick<PlaceKeeper, 'knowsVersion' | 'dismiss'> {
  const dismissed = new Map<string, number>();
  return {
    knowsVersion: (accountKey, version) =>
      version === outbox.written(accountKey) ||
      version === dismissed.get(accountKey) ||
      version === store.dismissed(accountKey),
    dismiss: (accountKey, version) => {
      dismissed.set(accountKey, version);
      store.dismiss(accountKey, version);
    },
  };
}

/** The server's markers, noted as what the server holds. */
function markerReader(deps: KeeperDeps, outbox: PlaceOutbox): PlaceKeeper['markers'] {
  return async (accountKey, timelines) => {
    const markers = await readMarkers(deps, accountKey, timelines);
    outbox.learn(accountKey, markers === null ? {} : placesOf(markers));
    return markers;
  };
}

/** A keeper that has restored no window yet. */
export function createPlaceKeeper(deps: KeeperDeps): PlaceKeeper {
  const { store } = deps;
  const outbox = createPlaceOutbox(deps);
  const tab = tabPlaces(store);
  const markers = markerReader(deps, outbox);
  const restored = new Set<string>();
  return {
    ...knownVersions(store, outbox),
    adopt: tab.adopt,
    current: tab.current,
    markers,
    advance: (target, id) => {
      if (tab.keep(target, id)) {
        outbox.queue(target, id);
      }
    },
    read: async (target) => {
      const { accountKey, timeline } = target;
      const server = keepsMarker(deps.refresh.getState(), target)
        ? await markers(accountKey, [timeline])
        : null;
      const place = newerPlace(server?.[timeline]?.last_read_id, store.get(accountKey, timeline));
      tab.see(target, place);
      return place;
    },
    isRestored: (windowId) => restored.has(windowId),
    markRestored: (windowId) => {
      restored.add(windowId);
    },
    leave: outbox.leave,
    stop: outbox.stop,
  };
}
