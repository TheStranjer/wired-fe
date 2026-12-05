/**
 * The reading places of one browser session (decision 22): a place only moves
 * forward, is stored locally at once (./tabPlaces) and queued for the server
 * (./placeOutbox), and each window is restored once. Listeners hear the
 * notifications place advance, here and on the server (the unread counts). The
 * keeper also knows which server markers the tab wrote or the reader dismissed.
 */
import { placesOf, readMarkers } from './placeMarkers';
import { createPlaceOutbox, type OutboxDeps, type PlaceOutbox } from './placeOutbox';
import { keepsMarker, newerPlace, type PlaceTarget } from './readingPlace';
import { type PlaceListener, type TabPlaces, tabPlaces } from './tabPlaces';
import type { Markers } from '../api/schemas/marker';
import type { PlaceStore, PlaceTimeline } from '../lib/placeTimeline';

export type { PlaceReach } from './tabPlaces';

/** What the keeper needs: local storage on top of what the server writes need. */
type KeeperDeps = Omit<OutboxDeps, 'taken'> & { readonly store: PlaceStore };

/** The session's reading places. */
export type PlaceKeeper = {
  /** The reader has seen up to entry `id`; an older id than the stored one is ignored. */
  readonly advance: (target: PlaceTarget, id: string) => void;
  /** Take `id`, which the server already holds, as the place; nothing is written back. */
  readonly adopt: TabPlaces['adopt'];
  /** This tab's place: as far as it has read or adopted, else the stored one. */
  readonly current: TabPlaces['current'];
  /** The place to restore: the newer of the server's marker and the local one. */
  readonly read: (target: PlaceTarget) => Promise<string | undefined>;
  /** Hear the notifications places advance; the returned function stops it. */
  readonly watch: (listener: PlaceListener) => () => void;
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

/** The listeners to the notifications places, and the way to tell them all. */
function listening(): { readonly tell: PlaceListener; readonly watch: PlaceKeeper['watch'] } {
  const listeners = new Set<PlaceListener>();
  return {
    tell: (accountKey, reach) => {
      for (const listener of listeners) {
        listener(accountKey, reach);
      }
    },
    watch: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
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
  const { tell, watch } = listening();
  const outbox = createPlaceOutbox({
    ...deps,
    taken: (accountKey) => {
      tell(accountKey, 'server');
    },
  });
  const tab = tabPlaces(store, tell);
  const markers = markerReader(deps, outbox);
  const restored = new Set<string>();
  return {
    ...knownVersions(store, outbox),
    adopt: tab.adopt,
    current: tab.current,
    markers,
    watch,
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
