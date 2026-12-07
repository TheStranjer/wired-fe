/**
 * Tab completion for `/list` (also behind `/as <who>`): the first argument
 * completes to a subcommand or a list title (`/list <title>` opens it), and
 * the list argument of `open`, `rename`, `delete`, `add` and `remove` to a
 * list title. A title of several words completes from whatever of it is typed.
 * The titles are the ones the app has read for the account the line acts as.
 * The subcommands are also the `choices` of `/list` (WFE-487), which the
 * provider reads its rows from, so the two cannot disagree.
 */
import { firstChoices, rowChoices } from './choiceRows';
import type { ArgumentChoice } from './choiceTypes';
import type { Described, Provider } from './complete';
import { LIST_SUBCOMMANDS } from './listContext';
import { findAccount } from '../accounts/findAccount';
import type { MessageKey } from '../i18n/messages';
import { t } from '../i18n/translate';
import { compareWords, wordsOf } from '../lib/words';
import type { AppState } from '../state/appState';

/** A `/list` line with at least one argument started: the `/as` account, then what precedes the word. */
const LIST_LINE = /^\s*(?:\/as\s+(\S+)\s+)?\/list\s+(.*)$/iu;

/** The subcommands whose first argument names a list. */
const LIST_ARGUMENT = ['open', 'rename', 'delete', 'add', 'remove'];

/** The key of the account a `/list` line acts as; null for any other line or nobody. */
export function listLineAccount(state: AppState, line: string): string | null {
  const found = LIST_LINE.exec(line);
  if (found === null) {
    return null;
  }
  const who = found[1];
  return who === undefined
    ? state.activeAccountKey
    : (findAccount(state.accounts, who)?.key ?? null);
}

/**
 * The titles that go on from `typed + word`, each cut down to what replaces
 * {@link word}: {@link typed} is the part of the title already on the line.
 */
function titles(word: string, typed: string, lists: readonly string[]): readonly string[] {
  const wanted = `${typed}${word}`.toLowerCase();
  return lists
    .filter((title) => title.toLowerCase().startsWith(wanted))
    .map((title) => title.slice(typed.length));
}

/** What {@link word} may complete to after the arguments {@link done}, unsorted. */
function wordsFor(word: string, done: string, lists: readonly string[]): readonly string[] {
  const [sub = '', ...rest] = wordsOf(done);
  if (LIST_ARGUMENT.includes(sub.toLowerCase())) {
    return titles(word, rest.map((each) => `${each} `).join(''), lists);
  }
  const typed = done === '' ? '' : `${wordsOf(done).join(' ')} `;
  const subs = LIST_SUBCOMMANDS.filter(
    (name) => done === '' && name.startsWith(word.toLowerCase()),
  );
  return [...subs, ...titles(word, typed, lists)];
}

/** The subcommands, each with what it does as the row of the suggestion list says it. */
const SUBCOMMAND_CHOICES: readonly ArgumentChoice[] = rowChoices([
  ['open', 'commands.defs.list.choices.open'],
  ['new', 'commands.defs.list.choices.new'],
  ['rename', 'commands.defs.list.choices.rename'],
  ['delete', 'commands.defs.list.choices.delete'],
  ['add', 'commands.defs.list.choices.add'],
  ['remove', 'commands.defs.list.choices.remove'],
]);

/** What `/list` takes once the arguments {@link given} are typed: a subcommand first; the titles after it are the provider's. */
export const listChoices = firstChoices(SUBCOMMAND_CHOICES);

/** The row of a list's title. */
const TITLE_ROW: MessageKey = 'commands.defs.list.choices.title';

/** The row of {@link word}: a subcommand right after `/list`, otherwise a list's title. */
function rowOf(word: string, before: string): Described {
  const first = LIST_LINE.exec(before)?.[2] === '';
  const subcommand = first ? SUBCOMMAND_CHOICES.find((one) => one.word === word) : undefined;
  return { word, label: word, description: subcommand?.description ?? t(TITLE_ROW) };
}

/**
 * The provider for the words after `/list`, over the lists {@link state}
 * holds; its rows say what each subcommand is and which words are lists.
 */
export function listProvider(state: AppState): Provider {
  return {
    describe: (candidate, before = '') => rowOf(candidate, before),
    accepts: (word, isFirstWord, line) =>
      !isFirstWord && !word.startsWith('@') && LIST_LINE.test(line ?? ''),
    candidates: (word, before = '') => {
      const done = LIST_LINE.exec(before)?.[2];
      if (done === undefined) {
        return [];
      }
      const lists = state.lists.get(listLineAccount(state, before) ?? '') ?? [];
      return wordsFor(
        word,
        done,
        lists.map((list) => list.title),
      ).toSorted(compareWords);
    },
    bare: true,
  };
}
