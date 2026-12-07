/**
 * The two helpers the fixed-word commands declare their `choices` with
 * (WFE-487, decision 6): a table of words with the catalog messages that
 * describe them, and the one-argument shape most of them share. Each word
 * reaches its messages as an argument of its own name, so a detail may say
 * `/win {move} '<number>'` without the translation touching the word.
 */

import { messageChoice } from './argumentChoice';
import type { ArgumentChoice, ArgumentChoices } from './choiceTypes';
import { type MessageKey, literals } from '../i18n/messages';

/** One word with the message of its one-line description and, where it needs one, of its detail. */
export type ChoiceRow = readonly [word: string, description: MessageKey, detail?: MessageKey];

/** The choices of {@link rows}, in the order given. */
export function rowChoices(rows: readonly ChoiceRow[]): readonly ArgumentChoice[] {
  return rows.map(([word, description, detail]) =>
    messageChoice(word, { description, detail }, literals(word)),
  );
}

/** What a command takes when only its first argument is a choice of {@link choices}: they, then nothing. */
export function firstChoices(choices: readonly ArgumentChoice[]): ArgumentChoices {
  return (given) => (given.length === 0 ? choices : []);
}
