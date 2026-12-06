/**
 * The vocabulary of `/focus` and `/swap` (decision 12): the direction words
 * (`left`, or vim's `h`) and the cycling words. The commands read these
 * lists, and the choices they declare (./directionChoices) spell the same
 * words, so what completes is exactly what the commands accept.
 */

import type { FocusStep } from '../windows/paneFocus';
import type { Direction } from '../windows/splitGeometry';

/** Every word that names a direction: the names and the vim letters. */
const DIRECTIONS: ReadonlyMap<string, Direction> = new Map([
  ['left', 'left'],
  ['h', 'left'],
  ['right', 'right'],
  ['l', 'right'],
  ['up', 'up'],
  ['k', 'up'],
  ['down', 'down'],
  ['j', 'down'],
]);

/** The words that cycle through the panes. */
const CYCLES: readonly ('next' | 'prev')[] = ['next', 'prev'];

/** The direction {@link word} names, or null. */
export function directionOf(word: string): Direction | null {
  return DIRECTIONS.get(word) ?? null;
}

/** The step {@link word} names: a direction, or `next` or `prev`; null for anything else. */
export function focusStepOf(word: string): FocusStep | null {
  const cycle = CYCLES.find((candidate) => candidate === word);
  return cycle ?? directionOf(word);
}
