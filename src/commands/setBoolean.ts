/**
 * The on/off knobs of `/set` (decision 6): which settings are switches, the
 * patch that turns one, and what turning one prints. Split out of
 * ./defs/set so that file keeps to its size limit.
 */

import { BOOLEAN_MEANINGS, shown } from './booleanWords';
import type { Settings } from '../state/settings';

/** One knob turned: the patch for the reducer and the word that prints. */
export type Turn = { readonly patch: Partial<Settings>; readonly word: string };

/** The listed keys whose value is a switch. */
export type BooleanKey =
  | 'avatars'
  | 'effects'
  | 'expandMedia'
  | 'images'
  | 'matrixPrivateReceipts'
  | 'matrixSendTyping'
  | 'matrixShareActivity'
  | 'matrixShields';

/** The patch turning the boolean knob {@link key} to {@link value}. */
function booleanPatch(key: BooleanKey, value: boolean): Partial<Settings> {
  switch (key) {
    case 'avatars':
      return { avatars: value };
    case 'effects':
      return { effects: value };
    case 'expandMedia':
      return { expandMedia: value };
    case 'images':
      return { images: value };
    case 'matrixPrivateReceipts':
      return { matrixPrivateReceipts: value };
    case 'matrixSendTyping':
      return { matrixSendTyping: value };
    case 'matrixShareActivity':
      return { matrixShareActivity: value };
    case 'matrixShields':
      return { matrixShields: value };
  }
}

/** Turn a boolean knob: the word's meaning becomes the patch, printed as on or off. */
export function booleanTurn(key: BooleanKey, raw: string): Turn | null {
  const value = BOOLEAN_MEANINGS.get(raw);
  if (value === undefined) {
    return null;
  }
  return { patch: booleanPatch(key, value), word: shown(value) };
}
