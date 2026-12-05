/**
 * The reading place as pure decisions (decision 22): which of two places is
 * newer, which windows keep one, which servers keep it too, and what a restore
 * does next with the lines loaded so far.
 */
import type { AppState } from './appState';
import type { LineData } from './buffer';
import { accountByKey, capabilitiesFor, windowAccountKey } from './selectors';
import { hasFeature } from '../capabilities/capabilities';
import { compareIds } from '../lib/compareIds';
import type { PlaceTimeline } from '../lib/placeTimeline';

/** The most pages a restore reads looking for the place, the first one counted. */
export const MAX_RESTORE_PAGES = 5;

/** Whose place, in which timeline. */
export type PlaceTarget = {
  readonly accountKey: string;
  readonly timeline: PlaceTimeline;
};

/** Whether `id` is newer than `than`; anything is newer than no place at all. */
export function isNewer(id: string, than: string | undefined): boolean {
  return than === undefined || compareIds(id, than) > 0;
}

/** The newer of two places, either of which may be missing. */
export function newerPlace(a: string | undefined, b: string | undefined): string | undefined {
  if (a === undefined) {
    return b;
  }
  return isNewer(a, b) ? a : b;
}

/** The place window `windowId` keeps: a signed-in home or notifications window's; else null. */
export function placeTargetOf(state: AppState, windowId: string): PlaceTarget | null {
  const kind = state.windows.windows.find((win) => win.id === windowId)?.ref.kind;
  const account = accountByKey(state, windowAccountKey(state, windowId));
  if (account === null || (kind !== 'home' && kind !== 'notifications')) {
    return null;
  }
  return { accountKey: account.key, timeline: kind };
}

/** Whether the target's server keeps a marker for its timeline (decision 5). */
export function keepsMarker(state: AppState, target: PlaceTarget): boolean {
  const capabilities = capabilitiesFor(state, target.accountKey);
  const flag = target.timeline === 'home' ? 'homeMarker' : 'notificationsMarker';
  return capabilities !== null && hasFeature(capabilities, flag);
}

/** The timeline entry id of a line (a boost's own id); null for a client message or a listen. */
export function entryIdOf(line: LineData): string | null {
  switch (line.kind) {
    case 'post':
      return line.status.id;
    case 'notification':
      return line.notification.id;
    case 'system':
    case 'listen':
      return null;
  }
}

/** The entry ids of `lines`, in their order. */
export function entryIdsOf(lines: readonly LineData[]): readonly string[] {
  return lines.map(entryIdOf).filter((id) => id !== null);
}

/** What a restore does next. */
type RestoreStep =
  | { readonly kind: 'found'; readonly id: string }
  | { readonly kind: 'older' }
  | { readonly kind: 'giveUp' };

/** How a restore ends or goes on: `stay` leaves the view where it is, silently. */
export type Step = RestoreStep | { readonly kind: 'stay' };

/** What a restore has to go on. */
type Search = {
  /** The loaded entry ids, oldest first. */
  readonly ids: readonly string[];
  readonly place: string;
  /** How many pages have been loaded. */
  readonly pages: number;
  /** Whether there is no older page to ask for. */
  readonly exhausted: boolean;
};

/**
 * `found` the place's own entry, or, when it is not listed (deleted, filtered)
 * but the lines reach past it, the newest entry older than it; else one more
 * page while there is one and fewer than {@link MAX_RESTORE_PAGES} are loaded.
 */
export function restoreStep({ ids, place, pages, exhausted }: Search): RestoreStep {
  const id = ids.includes(place) ? place : ids.findLast((one) => compareIds(one, place) < 0);
  if (id !== undefined) {
    return { kind: 'found', id };
  }
  return exhausted || pages >= MAX_RESTORE_PAGES ? { kind: 'giveUp' } : { kind: 'older' };
}
