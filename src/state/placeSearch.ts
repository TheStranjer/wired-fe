/**
 * The search a window makes for a place (decision 22), as pure steps: wait for
 * what was asked, catch up first when a jump names an entry newer than a filled
 * window holds, page older, and finish.
 */
import type { Buffer } from './buffer';
import type { HomeLines } from './homeShown';
import type { Jump } from './placeScreens';
import { restoreStep, type RestoreStep } from './readingPlace';
import { compareIds } from '../lib/compareIds';

/** Where the reader is being taken: the window's own place, or a jump's. */
export type Goal = { readonly place: string | undefined; readonly accountKey: string } | Jump;

/** How the search ends or goes on: `stay` leaves the view where it is, silently. */
export type Step = RestoreStep | { readonly kind: 'stay' };

/** How far the search for `goal` has got: `asked` marks the page awaited. */
export type Progress = {
  readonly goal: Goal | null;
  readonly pages: number;
  readonly asked: unknown;
  /** The lines as they stood when a catch-up was asked for. */
  readonly behind: Buffer['lines'] | null;
  readonly done: boolean;
};

/** A search that has looked at nothing yet. */
export function startedSearch(goal: Goal | null): Progress {
  return { goal, pages: 0, asked: undefined, behind: null, done: false };
}

/** Whether `goal` is a jump rather than the window's own place. */
export function isJump(goal: Goal): goal is Jump {
  return 'catchUp' in goal;
}

/**
 * The search to go on with for `goal`, or the fresh one a new goal starts; null
 * when nothing is to be done. A window's own place is not started on once the
 * window was restored or jumped (`restored`).
 */
export function searchFor(goal: Goal | null, held: Progress, restored: boolean): Progress | null {
  if (goal === null) {
    return null;
  }
  if (held.goal !== goal) {
    return restored && !isJump(goal) ? null : startedSearch(goal);
  }
  return held.done ? null : held;
}

/** What there is to look through. */
export type Look = { readonly buffer: Buffer; readonly lines: HomeLines };

/** Whether there is an answer to look at: what was asked for has landed, or failed. */
function answered({ buffer, lines }: Look, { behind, asked }: Progress): boolean {
  if (behind === buffer.lines) {
    return false;
  }
  if (buffer.load === 'error') {
    return true;
  }
  return buffer.load === 'loaded' && lines.mark !== asked;
}

/** Whether a jump into a filled window names an entry newer than all it holds. */
function isBehind({ buffer, lines }: Look, goal: Goal): boolean {
  if (!isJump(goal) || !goal.catchUp || buffer.load !== 'loaded') {
    return false;
  }
  const newest = lines.ids.at(-1);
  return newest === undefined || compareIds(newest, goal.place) < 0;
}

/** The next step towards `place`, after `pages` pages. */
function stepFor({ buffer, lines }: Look, place: string | undefined, pages: number): Step {
  if (place === undefined || buffer.load === 'error') {
    return { kind: 'stay' };
  }
  const { ids, exhausted } = lines;
  const step = restoreStep({ ids, place, pages, exhausted });
  return step.kind === 'giveUp' && ids.length === 0 ? { kind: 'stay' } : step;
}

/** What to do now, and how far the search is once done. */
export type Move =
  | { readonly kind: 'wait' }
  | { readonly kind: 'catchUp' | 'older'; readonly progress: Progress }
  | { readonly kind: 'finish'; readonly progress: Progress; readonly step: Step };

/** The next move of the search `progress` is of. */
export function nextMove(look: Look, goal: Goal, progress: Progress): Move {
  if (!answered(look, progress)) {
    return { kind: 'wait' };
  }
  if (progress.behind === null && isBehind(look, goal)) {
    return { kind: 'catchUp', progress: { ...progress, behind: look.buffer.lines } };
  }
  const pages = progress.pages + 1;
  const step = stepFor(look, goal.place, pages);
  const next = { ...progress, pages, asked: look.lines.mark };
  return step.kind === 'older'
    ? { kind: 'older', progress: next }
    : { kind: 'finish', progress: { ...next, done: true }, step };
}
