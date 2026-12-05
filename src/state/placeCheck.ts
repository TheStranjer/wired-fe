/**
 * Whether the reader has read further on another device (decision 22): the
 * server's markers of each account that shows its home are compared with this
 * tab's places. A newer home marker is asked about unless this tab wrote or
 * dismissed it, or the reader is already past it; a newer notifications marker
 * is adopted without asking.
 */
import type { AppState } from './appState';
import { accountsToCheck, readPast } from './homeShown';
import type { PlaceKeeper } from './placeKeeper';
import type { PlaceScreens } from './placeScreens';
import { isNewer, keepsMarker } from './readingPlace';
import type { Markers } from '../api/schemas/marker';

/** A question to put to the reader: go to this place? */
export type PlaceAsk = {
  readonly accountKey: string;
  /** The server's home place. */
  readonly id: string;
  /** The version of the marker that holds it. */
  readonly version: number;
};

/** What checking works with. */
export type CheckDeps = {
  readonly keeper: PlaceKeeper;
  readonly screens: PlaceScreens;
  readonly getState: () => AppState;
};

/** What a check found, and whether some account's markers could not be read. */
export type Checked = { readonly asks: readonly PlaceAsk[]; readonly failed: boolean };

/** The home question the account's markers raise, if any; a place already read is adopted. */
function homeAsk(deps: CheckDeps, accountKey: string, { home }: Markers): PlaceAsk | null {
  const { keeper, screens, getState } = deps;
  const target = { accountKey, timeline: 'home' } as const;
  if (home === undefined || !isNewer(home.last_read_id, keeper.current(target))) {
    return null;
  }
  const { last_read_id: id, version } = home;
  if (keeper.knowsVersion(accountKey, version)) {
    return null;
  }
  if (readPast(getState(), screens.bottomEntries, { accountKey, id })) {
    keeper.adopt(target, id);
    return null;
  }
  return { accountKey, id, version };
}

/** One account's check; undefined when its markers could not be read. */
async function checkAccount(
  deps: CheckDeps,
  accountKey: string,
): Promise<PlaceAsk | null | undefined> {
  const notifications = { accountKey, timeline: 'notifications' } as const;
  const timelines = keepsMarker(deps.getState(), notifications)
    ? (['home', 'notifications'] as const)
    : (['home'] as const);
  const markers = await deps.keeper.markers(accountKey, timelines);
  if (markers === null) {
    return undefined;
  }
  if (markers.notifications !== undefined) {
    deps.keeper.adopt(notifications, markers.notifications.last_read_id);
  }
  return homeAsk(deps, accountKey, markers);
}

/** Check every account that shows its home; the focused window's account comes first. */
export async function checkPlaces(deps: CheckDeps): Promise<Checked> {
  const found = await Promise.all(
    accountsToCheck(deps.getState()).map(async (key) => await checkAccount(deps, key)),
  );
  return {
    asks: found.filter((ask) => ask !== null && ask !== undefined),
    failed: found.includes(undefined),
  };
}
