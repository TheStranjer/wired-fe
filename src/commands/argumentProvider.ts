/**
 * Tab completion of command arguments from declarations (WFE-482, decision
 * 6): a command that has `choices` (./types) gets its arguments completed and
 * described by this one provider, so no command needs a provider module of
 * its own. It reads the line the way the command line does: the first word
 * names a command (a name or an alias), `/as <account>` in front of it is
 * skipped, and a `//literal` line is text, not a command. A `@handle`, `#tag`
 * or `:emoji:` word is left to the providers of the buffers' words.
 */

import { carries } from './available';
import type { ArgumentChoice, ChoiceContext } from './choiceTypes';
import type { Described, Provider } from './complete';
import { withoutFlags } from './flagChoices';
import type { CommandDefinition, Registry } from './types';
import { compareWords, wordsOf } from '../lib/words';

/** The word that starts a command on the command line. */
const COMMAND_PREFIX = '/';

/**
 * A word that starts `@`, `#` or `:` is a handle, a tag or an emoji, which the
 * providers of the buffers' words complete anywhere in the line (`/vsplit
 * whois @la`), so this provider leaves it to them.
 */
const BUFFER_WORD = /^[@#:]/u;

/** The command that runs another one as an account: its name and the account come first. */
const AS_WORD = '/as';

/** The command a line calls and the argument words already typed after it. */
type Called = {
  readonly definition: CommandDefinition;
  readonly given: readonly string[];
};

/**
 * What the line made of {@link words} calls: the command of its first word
 * (after `/as <account>`) and the words behind it. Null when that word is no
 * registered command, or is a `//literal`.
 */
export function calledBy(registry: Registry, words: readonly string[]): Called | null {
  const rest = words[0]?.toLowerCase() === AS_WORD ? words.slice(2) : words;
  const [first = '', ...given] = rest;
  if (!first.startsWith(COMMAND_PREFIX) || first.startsWith(COMMAND_PREFIX.repeat(2))) {
    return null;
  }
  const definition = registry.byName.get(first.slice(1).toLowerCase());
  return definition === undefined ? null : { definition, given };
}

/** The choices the command of {@link line} offers after {@link before}, for the backend of {@link context}. */
function choicesAfter(
  registry: Registry,
  before: string,
  context: ChoiceContext,
): readonly ArgumentChoice[] {
  const called = calledBy(registry, wordsOf(before));
  const given = withoutFlags(called?.definition.flags ?? [], called?.given ?? []);
  const choices = called?.definition.choices?.(given, context) ?? [];
  return choices.filter((one) => carries(one.requires, context.capabilities));
}

/** The row the suggestion list shows for {@link found}: its word, description and detail; undefined for none. */
export function rowOf(found: ArgumentChoice | undefined): Described | undefined {
  if (found === undefined) {
    return undefined;
  }
  const { word, description, detail } = found;
  const row = { word, label: word, description };
  return detail === undefined ? row : { ...row, detail };
}

/**
 * The provider for arguments of commands that declare `choices`: it accepts
 * any word but the line's first on a line that calls such a command, and asks
 * about the empty word after a space, so the list opens as soon as the space
 * is typed. Its candidates are the declared words that start with what is
 * typed, in any case, and its rows carry the description and the detail. A
 * command without `choices` is left to the providers behind this one.
 * {@link registry} is the one the active backend can do and {@link context}
 * is what the declarations may read.
 */
export function argumentProvider(registry: Registry, context: ChoiceContext): Provider {
  return {
    accepts: (word, isFirstWord, line) =>
      !isFirstWord &&
      !BUFFER_WORD.test(word) &&
      calledBy(registry, wordsOf(line ?? ''))?.definition.choices !== undefined,
    candidates: (word, before = '') => {
      const prefix = word.toLowerCase();
      return choicesAfter(registry, before, context)
        .map((one) => one.word)
        .filter((candidate) => candidate.toLowerCase().startsWith(prefix))
        .toSorted(compareWords);
    },
    describe: (candidate, before = ''): Described | undefined => {
      return rowOf(choicesAfter(registry, before, context).find((one) => one.word === candidate));
    },
    bare: true,
  };
}
