/**
 * The vocabulary of `/display` (decision 15): the keys a window can override
 * and the words each takes. The command reads these lists, and the choices it
 * declares (./displayChoices) spell the same words, so what completes is
 * exactly what the command accepts.
 */

import { BOOLEAN_MEANINGS } from './booleanWords';
import { DENSITIES } from '../state/settings';

/** The display values a window can override, in the order they print. */
export const DISPLAY_KEYS = ['density', 'avatars', 'images'] as const;

/** One of {@link DISPLAY_KEYS}. */
export type DisplayKey = (typeof DISPLAY_KEYS)[number];

/** The word that clears overrides. */
export const RESET_WORD = 'reset';

/** Whether {@link word} names a display key. */
export function isDisplayKey(word: string): word is DisplayKey {
  const keys: readonly string[] = DISPLAY_KEYS;
  return keys.includes(word);
}

/** Whether {@link word} is one of {@link DENSITIES}. */
export function isDensity(word: string): word is (typeof DENSITIES)[number] {
  const densities: readonly string[] = DENSITIES;
  return densities.includes(word);
}

/** The words {@link key} takes; every switch takes the words of {@link BOOLEAN_MEANINGS}. */
export function valuesOf(key: DisplayKey): readonly string[] {
  return key === 'density' ? DENSITIES : [...BOOLEAN_MEANINGS.keys()];
}
