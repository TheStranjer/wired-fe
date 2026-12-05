/**
 * Tab completion of the filter words after `/notifications` and its aliases
 * (decision 6): the first argument completes to the filters and the cycling
 * words; `reactions` only where the instance has them.
 */

import type { Provider } from './complete';
import { FILTER_STEPS, NOTIFICATION_FILTERS } from '../lib/notificationFilter';
import { compareWords } from '../lib/words';

/** A line that is the command and its first, unfinished word. */
const FIRST_ARGUMENT = /^\s*\/(?:notifications|notifs|n)\s+[a-z]*$/iu;

/** The provider for the word after `/notifications`; {@link reactions} offers that filter too. */
export function notificationProvider(reactions: boolean): Provider {
  const words = [...NOTIFICATION_FILTERS, ...FILTER_STEPS].filter(
    (word) => word !== 'reactions' || reactions,
  );
  return {
    accepts: (_word, isFirstWord, line) => !isFirstWord && FIRST_ARGUMENT.test(line ?? ''),
    candidates: (word) => {
      const prefix = word.toLowerCase();
      return words.filter((candidate) => candidate.startsWith(prefix)).toSorted(compareWords);
    },
  };
}
