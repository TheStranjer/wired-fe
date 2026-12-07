/**
 * The helper a command's `choices` declaration builds its words with (WFE-482,
 * decision 6): a choice whose description and detail are translated when they
 * are read, never when the declaring module loads, so a language switch
 * redraws the list in the new language (decision 19).
 */

import type { ArgumentChoice } from './choiceTypes';
import type { MessageKey, MessageValues } from '../i18n/messages';
import { t } from '../i18n/translate';

/**
 * The choice {@link word}, described by {@link description} (one line) and,
 * where the word needs more than a line, {@link detail} (the tooltip). Both
 * are functions, e.g. `() => t('key')`, called each time the text is read.
 */
export function choice(
  word: string,
  description: () => string,
  detail?: () => string,
): ArgumentChoice {
  if (detail === undefined) {
    return {
      word,
      get description(): string {
        return description();
      },
    };
  }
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

/**
 * The choice {@link word} whose description (one line) and detail (a tooltip,
 * where it needs one) are the catalog messages of {@link messages}, read with
 * {@link values} each time they are shown. A word the reader types goes in
 * {@link values} as an argument (`literals(word)`), never as message text.
 * {@link messages}`.requires` names the backend flags the word needs (see
 * {@link ArgumentChoice.requires}); the text stays lazy, so a language switch
 * still redraws it.
 */
export function messageChoice(
  word: string,
  messages: {
    readonly description: MessageKey;
    readonly detail?: MessageKey | undefined;
    readonly requires?: ArgumentChoice['requires'];
  },
  values?: MessageValues,
): ArgumentChoice {
  const { description, detail, requires } = messages;
  const made = choice(
    word,
    () => t(description, values),
    detail === undefined ? undefined : () => t(detail, values),
  );
  return requires === undefined
    ? made
    : Object.defineProperty(made, 'requires', { value: requires, enumerable: true });
}
