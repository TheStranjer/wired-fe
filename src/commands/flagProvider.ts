/**
 * Tab completion of `--flags` and their values (WFE-485, decision 6) from the
 * `flags` of the command a line calls: a word that starts with `-` completes to
 * the flags not yet typed, each described, and the word after a flag that takes
 * one completes to its values. It sits in front of every other provider of
 * arguments, post labels and the older word lists included, because a flag or
 * its value is no label and no list title; any other word is left to them. It
 * reads the line as ending at the word, like the older providers.
 */

import { calledBy, rowOf } from './argumentProvider';
import { carries } from './available';
import type { ArgumentChoice, ChoiceContext } from './choiceTypes';
import type { Provider } from './complete';
import { flagChoices } from './flagChoices';
import type { Registry } from './types';
import { compareWords, wordsOf } from '../lib/words';

/** A word and the text of the line in front of it. */
type Placed = { readonly word: string; readonly before: string };

/** What the flags of the command the line calls offer for the word at {@link at}; null when it is not theirs. */
function offered(
  registry: Registry,
  context: ChoiceContext,
  at: Placed,
): readonly ArgumentChoice[] | null {
  const called = calledBy(registry, wordsOf(at.before));
  const flags = called?.definition.flags;
  if (called === null || flags === undefined) {
    return null;
  }
  const found = flagChoices(flags, { given: called.given, typing: at.word }, context);
  return found?.filter((one) => carries(one.requires, context.capabilities)) ?? null;
}

/** The text of {@link line} in front of its last word, {@link word}. */
function beforeWord(line: string, word: string): string {
  return line.slice(0, line.length - word.length);
}

/**
 * The provider for the flags of commands that list `flags`, and the values of
 * the flags that take one. {@link registry} is the one the active backend can
 * do and {@link context} what the values may read.
 */
export function flagProvider(registry: Registry, context: ChoiceContext): Provider {
  return {
    accepts: (word, isFirstWord, line = '') =>
      !isFirstWord && offered(registry, context, { word, before: beforeWord(line, word) }) !== null,
    candidates: (word, before = '') =>
      (offered(registry, context, { word, before }) ?? [])
        .map((one) => one.word)
        .filter((candidate) => candidate.toLowerCase().startsWith(word.toLowerCase()))
        .toSorted(compareWords),
    describe: (candidate, before = '') =>
      rowOf(
        offered(registry, context, { word: candidate, before })?.find(
          (one) => one.word === candidate,
        ),
      ),
    bare: true,
  };
}
