/**
 * The helper a command's `choices` declaration builds its words with (WFE-482,
 * decision 6): a choice whose description and detail are translated when they
 * are read, never when the declaring module loads, so a language switch
 * redraws the list in the new language (decision 19).
 */

import type { ArgumentChoice } from './choiceTypes';

/**
 * The choice {@link word}, described by {@link description} (one line) and
 * {@link detail} (the tooltip). Both are functions, e.g. `() => t('key')`,
 * called each time the text is read.
 */
export function choice(
  word: string,
  description: () => string,
  detail: () => string,
): ArgumentChoice {
  return {
    word,
    get description(): string {
      return description();
    },
    get detail(): string {
      return detail();
    },
  };
}
