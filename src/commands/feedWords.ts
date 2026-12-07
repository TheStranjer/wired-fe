/**
 * Tab completion for `/feed` (decision 6 and 14): the first argument completes
 * to a subcommand or a feed name (`/feed <name>` opens it), the feed argument
 * of `open`, `add`, `rm`, `rename` and `delete` to a feed name, and the source
 * words of `new`, `add` and `rm` to `<who>:<kind>` — `*` or a signed-in
 * account's `@handle`, then one of the source kinds. The new name of `new` and
 * `rename` is the reader's to make up, so it completes to nothing. The
 * subcommands are also the `choices` of `/feed` (WFE-487), which the provider
 * reads its rows from, so the two cannot disagree.
 */

import { firstChoices, rowChoices } from './choiceRows';
import type { ArgumentChoice } from './choiceTypes';
import type { Described, Provider } from './complete';
import { FEED_SUBCOMMANDS } from './feedArgs';
import type { MessageKey } from '../i18n/messages';
import { t } from '../i18n/translate';
import { compareWords, wordsOf } from '../lib/words';
import type { AppState } from '../state/appState';
import { PLAIN_SOURCES } from '../state/feeds';

/** A line that is a `/feed` command with at least one argument started. */
const FEED_LINE = /^\s*\/feed\s/iu;

/** The subcommands whose first argument names a saved feed. */
const FEED_ARGUMENT = ['open', 'edit', 'add', 'rm', 'rename', 'delete'];

/** The subcommands whose words after the feed's name are sources. */
const SOURCE_ARGUMENT = ['new', 'add', 'rm'];

/** The source kinds that take no argument, and `tag:` which wants one more. */
const SOURCE_KINDS = [...PLAIN_SOURCES, 'tag:'];

/** The `<who>:` words a source can start with: every account and `*` for all of them. */
function whoWords(state: AppState): readonly string[] {
  return ['*', ...state.accounts.map((account) => `@${account.handle}`)];
}

/** Every `<who>:<kind>` word that starts with {@link word}, ignoring case. */
function sourceWords(word: string, state: AppState): readonly string[] {
  const lower = word.toLowerCase();
  const all = whoWords(state).flatMap((who) => SOURCE_KINDS.map((kind) => `${who}:${kind}`));
  return all.filter((candidate) => candidate.toLowerCase().startsWith(lower));
}

/** The names of the saved feeds that start with {@link prefix}, ignoring case and a leading `~`. */
function feedNames(prefix: string, state: AppState): readonly string[] {
  const lower = prefix.toLowerCase().replace(/^~/u, '');
  return state.settings.feeds
    .map((feed) => feed.name)
    .filter((name) => name.toLowerCase().startsWith(lower));
}

/** What the word after {@link before}'s words may complete to, unsorted. */
function wordsFor(word: string, before: string, state: AppState): readonly string[] {
  const done = wordsOf(before);
  const position = done.length;
  const sub = (done[1] ?? '').toLowerCase();
  if (position === 1) {
    const subs = FEED_SUBCOMMANDS.filter((name) => name.startsWith(word.toLowerCase()));
    return [...subs, ...feedNames(word, state)];
  }
  if (position === 2 && FEED_ARGUMENT.includes(sub)) {
    return feedNames(word, state);
  }
  return position >= 3 && SOURCE_ARGUMENT.includes(sub) ? sourceWords(word, state) : [];
}

/** The subcommands, each with what it does as the row of the suggestion list says it, in the order {@link FEED_SUBCOMMANDS} lists them. */
const SUBCOMMAND_CHOICES: readonly ArgumentChoice[] = rowChoices([
  ['list', 'commands.defs.feed.choices.list'],
  ['new', 'commands.defs.feed.choices.new'],
  ['add', 'commands.defs.feed.choices.add'],
  ['rm', 'commands.defs.feed.choices.rm'],
  ['rename', 'commands.defs.feed.choices.rename'],
  ['delete', 'commands.defs.feed.choices.delete'],
  ['open', 'commands.defs.feed.choices.open'],
  ['edit', 'commands.defs.feed.choices.edit'],
]);

/** What `/feed` takes once the arguments {@link given} are typed: a subcommand first; the names and sources after it are the provider's. */
export const feedChoices = firstChoices(SUBCOMMAND_CHOICES);

/** The rows of a source word (`@lain:home`) and of a saved feed's name. */
const SOURCE_ROW: MessageKey = 'commands.defs.feed.choices.source';
const SAVED_ROW: MessageKey = 'commands.defs.feed.choices.saved';

/** The row for {@link word} of the words {@link before}: a subcommand, a source or a saved feed. */
function rowOf(word: string, before: string): Described {
  const done = wordsOf(before);
  const sub = (done[1] ?? '').toLowerCase();
  const subcommand =
    done.length === 1
      ? SUBCOMMAND_CHOICES.find((one) => one.word === word)?.description
      : undefined;
  const isSource = done.length >= 3 && SOURCE_ARGUMENT.includes(sub);
  const kind = isSource ? SOURCE_ROW : SAVED_ROW;
  return { word, label: word, description: subcommand ?? t(kind) };
}

/**
 * The provider for the words after `/feed`, over the accounts and feeds
 * {@link state} holds; its rows say what each subcommand, source and saved
 * feed is.
 */
export function feedProvider(state: AppState): Provider {
  return {
    accepts: (_word, isFirstWord, line) => !isFirstWord && FEED_LINE.test(line ?? ''),
    candidates: (word, before = '') => wordsFor(word, before, state).toSorted(compareWords),
    describe: (candidate, before = '') => rowOf(candidate, before),
  };
}
