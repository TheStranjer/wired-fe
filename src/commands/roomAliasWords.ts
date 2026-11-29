/**
 * Tab completion of the room after `/join`, `/part` and `/leave` (WFE-372,
 * decision 6): a first argument that starts with `#` completes to the aliases
 * of the rooms the focused window's account has joined (the canonical alias
 * and the alternatives, `m.room.canonical_alias`). It stands ahead of the
 * hashtag provider, which would otherwise take every `#` word.
 */

import type { Provider } from './complete';
import { compareWords } from '../lib/words';
import type { AppState } from '../state/appState';
import { joinedAliases } from '../state/matrixRoomAlias';
import { windowAccountKey } from '../state/selectors';
import { activeWindow } from '../windows/model';

/** A line that is one of the room commands and its first, unfinished `#` argument. */
const FIRST_ALIAS = /^\s*\/(?:join|part|leave)\s+#\S*$/iu;

/** The provider for the alias that follows `/join`, `/part` or `/leave`. */
export function roomAliasProvider(state: AppState): Provider {
  return {
    accepts: (_word, isFirstWord, line) => !isFirstWord && FIRST_ALIAS.test(line ?? ''),
    candidates: (word) => {
      const prefix = word.toLowerCase();
      const accountKey = windowAccountKey(state, activeWindow(state.windows).id);
      const aliases = joinedAliases(state, accountKey);
      return [...new Set(aliases)]
        .filter((alias) => alias.toLowerCase().startsWith(prefix))
        .toSorted(compareWords);
    },
  };
}
