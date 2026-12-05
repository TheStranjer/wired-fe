/**
 * When places go to the server (decision 22): at most once per 30 s per
 * account (a trailing throttle), and at once, with `keepalive`, when the page
 * is left. Only places newer than what the server is known to hold, and only
 * for timelines it keeps, are sent; what fails stays queued for the next save.
 */
import { type MarkerDeps, type Places, placesOf, readMarkers, writeMarkers } from './placeMarkers';
import { isNewer, keepsMarker, newerPlace, type PlaceTarget } from './readingPlace';
import type { After } from '../api/streamTimer';
import type { PlaceTimeline } from '../lib/placeTimeline';

/** The least time between two throttled writes of one account. */
const THROTTLE_MS = 30_000;

/** Every timeline with a place. */
const TIMELINES: readonly PlaceTimeline[] = ['home', 'notifications'];

/** One account's writes. */
type Box = {
  /** The newest places the server is known to hold. */
  held: Places;
  /** The newest places the reader reached. */
  pending: Places;
  /** The places on their way in a `keepalive` write, so leaving twice sends once. */
  leaving: Places;
  /** Cancels the waiting throttled write; null when none waits. */
  cancel: (() => void) | null;
  /** The version of the home marker this tab last wrote. */
  written: number | undefined;
};

/** What the outbox needs. */
export type OutboxDeps = MarkerDeps & {
  readonly after: After;
  /** The server now holds a newer notifications place of the account. */
  readonly taken: (accountKey: string) => void;
};

/** The outbox's state. */
type Desk = { readonly deps: OutboxDeps; readonly boxes: Map<string, Box> };

/** The account's box, made on first use. */
function boxOf(desk: Desk, accountKey: string): Box {
  const box = desk.boxes.get(accountKey) ?? {
    held: {},
    pending: {},
    leaving: {},
    cancel: null,
    written: undefined,
  };
  desk.boxes.set(accountKey, box);
  return box;
}

/** `into` with every newer place of `from`. */
function merged(into: Places, from: Places): Places {
  const places: Places = { ...into };
  for (const timeline of TIMELINES) {
    const place = newerPlace(into[timeline], from[timeline]);
    if (place !== undefined) {
      places[timeline] = place;
    }
  }
  return places;
}

/** Note what the server holds. */
function learn(desk: Desk, accountKey: string, places: Places): void {
  const box = boxOf(desk, accountKey);
  box.held = merged(box.held, places);
}

/** The queued places the server keeps, does not hold yet and is not already being sent. */
function due(desk: Desk, accountKey: string, keepalive: boolean): Places {
  const { held, pending, leaving } = boxOf(desk, accountKey);
  const state = desk.deps.refresh.getState();
  const places: Places = {};
  for (const timeline of TIMELINES) {
    const id = pending[timeline];
    const sent = keepalive && leaving[timeline] === id;
    if (id !== undefined && !sent && isNewer(id, held[timeline])) {
      if (keepsMarker(state, { accountKey, timeline })) {
        places[timeline] = id;
      }
    }
  }
  return places;
}

/** Write what is due. */
async function post(desk: Desk, accountKey: string, keepalive: boolean): Promise<void> {
  const places = due(desk, accountKey, keepalive);
  if (Object.keys(places).length === 0) {
    return;
  }
  const box = boxOf(desk, accountKey);
  if (keepalive) {
    box.leaving = places;
  }
  const markers = await writeMarkers(desk.deps, accountKey, { places, keepalive });
  if (keepalive) {
    box.leaving = {};
  }
  if (markers !== null) {
    took(desk, accountKey, { places, version: markers.home?.version });
  }
}

/** The server took `places`; `version` is that of the home marker it answered. */
function took(
  desk: Desk,
  accountKey: string,
  { places, version }: { readonly places: Places; readonly version: number | undefined },
): void {
  learn(desk, accountKey, places);
  if (places.home !== undefined) {
    boxOf(desk, accountKey).written = version;
  }
  if (places.notifications !== undefined) {
    desk.deps.taken(accountKey);
  }
}

/**
 * The throttled write: the server's markers are read first, so a place another
 * client has since moved past is not written back over it.
 */
async function send(desk: Desk, accountKey: string): Promise<void> {
  const wanted = TIMELINES.filter((one) => one in due(desk, accountKey, false));
  if (wanted.length === 0) {
    return;
  }
  const server = await readMarkers(desk.deps, accountKey, wanted);
  learn(desk, accountKey, server === null ? {} : placesOf(server));
  // Another client may already have taken the server past this place.
  if (wanted.includes('notifications') && !('notifications' in due(desk, accountKey, false))) {
    desk.deps.taken(accountKey);
  }
  await post(desk, accountKey, false);
}

/** Queue a place the reader reached, and start the throttle when none runs. */
function queue(desk: Desk, { accountKey, timeline }: PlaceTarget, id: string): void {
  const box = boxOf(desk, accountKey);
  box.pending = merged(box.pending, { [timeline]: id });
  if (box.cancel === null && isNewer(id, box.held[timeline])) {
    box.cancel = desk.deps.after(() => {
      box.cancel = null;
      void send(desk, accountKey);
    }, THROTTLE_MS);
  }
}

/** Cancel every waiting write. */
function stop(desk: Desk): void {
  for (const box of desk.boxes.values()) {
    box.cancel?.();
    box.cancel = null;
  }
}

/** The writes of every account. */
export type PlaceOutbox = {
  readonly learn: (accountKey: string, places: Places) => void;
  /** The version of the home marker this tab last wrote for the account. */
  readonly written: (accountKey: string) => number | undefined;
  readonly queue: (target: PlaceTarget, id: string) => void;
  /** Send everything due now, surviving the page closing. */
  readonly leave: () => void;
  readonly stop: () => void;
};

/** An empty outbox. */
export function createPlaceOutbox(deps: OutboxDeps): PlaceOutbox {
  const desk: Desk = { deps, boxes: new Map() };
  return {
    learn: (accountKey, places) => {
      learn(desk, accountKey, places);
    },
    written: (accountKey) => boxOf(desk, accountKey).written,
    queue: (target, id) => {
      queue(desk, target, id);
    },
    leave: () => {
      stop(desk);
      for (const accountKey of desk.boxes.keys()) {
        void post(desk, accountKey, true);
      }
    },
    stop: () => {
      stop(desk);
    },
  };
}
