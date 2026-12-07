/**
 * The completion of `--flags` (WFE-485, decision 6), from the `flags` a command
 * lists (./choiceTypes `FlagSpec`, exported by the parser that reads each):
 * a word that starts with `-` offers the flags not yet typed, and the word
 * after a flag that takes one offers that flag's values. Pure.
 */

import { messageChoice } from './argumentChoice';
import type { ArgumentChoice, ChoiceContext, FlagSpec } from './choiceTypes';

/** The flag of {@link flags} that {@link word} spells, in any case; undefined for none. */
function flagOf(flags: readonly FlagSpec[], word: string | undefined): FlagSpec | undefined {
  return flags.find((spec) => spec.flag === word?.toLowerCase());
}

/** Where on the line a word is typed: the argument words {@link given} before it, and the word {@link typing}. */
export type Typed = { readonly given: readonly string[]; readonly typing: string };

/**
 * What the flags {@link flags} offer for the word typed at {@link at}: the values of the flag right before it when that takes
 * one, else the flags not yet used when it starts with `-`. Null when neither
 * applies, so the word is left to the command's own choices.
 */
export function flagChoices(
  flags: readonly FlagSpec[],
  at: Typed,
  context: ChoiceContext,
): readonly ArgumentChoice[] | null {
  const { given, typing } = at;
  const valued = flagOf(flags, given.at(-1));
  if (valued?.values !== undefined) {
    return valued.values(context);
  }
  if (!typing.startsWith('-')) {
    return null;
  }
  const used = given.map((word) => word.toLowerCase());
  return flags
    .filter((spec) => !used.includes(spec.flag))
    .map((spec) => messageChoice(spec.flag, spec));
}

/** {@link given} without the flags of {@link flags} and the words they took, which are not the command's own arguments. */
export function withoutFlags(
  flags: readonly FlagSpec[],
  given: readonly string[],
): readonly string[] {
  const kept: string[] = [];
  let taken = false;
  for (const word of given) {
    const spec = flagOf(flags, word);
    if (taken) {
      taken = false;
    } else if (spec === undefined) {
      kept.push(word);
    } else {
      taken = spec.values !== undefined;
    }
  }
  return kept;
}
