/**
 * The argument choices of the commands that take a view (WFE-484, decision
 * 6): the first argument of `/vsplit`, `/split` and `/float` is one of the
 * view words of ./viewSpec, and after `/float` also `move` and `size`. Later
 * words are the open commands' own arguments (`@handle`, `#tag`), which the
 * providers of the buffers' words already complete anywhere in the line. The
 * words are the ones ./viewSpec reads, so what completes is exactly what the
 * commands accept; ./argumentProvider turns the declarations into completion.
 */

import { messageChoice } from './argumentChoice';
import type { ArgumentChoice } from './choiceTypes';
import { type MessageKey, literals } from '../i18n/messages';

/** One view word with its description and, where it takes an argument, its detail. */
type Row = readonly [word: string, description: MessageKey, detail?: MessageKey];

/** The view words, each described; those that take an argument say how. */
const ROWS: readonly Row[] = [
  ['home', 'commands.view_choices.home.description'],
  ['local', 'commands.view_choices.local.description'],
  ['federated', 'commands.view_choices.federated.description'],
  ['connected', 'commands.view_choices.connected.description'],
  ['trending', 'commands.view_choices.trending.description'],
  ['notifications', 'commands.view_choices.notifications.description'],
  ['bookmarks', 'commands.view_choices.bookmarks.description'],
  ['composer', 'commands.view_choices.composer.description'],
  ['requests', 'commands.view_choices.requests.description'],
  ['scheduled', 'commands.view_choices.scheduled.description'],
  ['drafts', 'commands.view_choices.drafts.description'],
  ['filters', 'commands.view_choices.filters.description'],
  ['tag', 'commands.view_choices.tag.description', 'commands.view_choices.tag.detail'],
  ['search', 'commands.view_choices.search.description', 'commands.view_choices.search.detail'],
  ['dm', 'commands.view_choices.dm.description', 'commands.view_choices.dm.detail'],
  ['whois', 'commands.view_choices.whois.description', 'commands.view_choices.whois.detail'],
  ['profile', 'commands.view_choices.profile.description', 'commands.view_choices.profile.detail'],
  ['thread', 'commands.view_choices.thread.description', 'commands.view_choices.thread.detail'],
  ['feed', 'commands.view_choices.feed.description', 'commands.view_choices.feed.detail'],
  ['list', 'commands.view_choices.list.description', 'commands.view_choices.list.detail'],
  ['lists', 'commands.view_choices.lists.description'],
  ['win', 'commands.view_choices.win.description', 'commands.view_choices.win.detail'],
];

/** The view words as choices, in the order ./viewSpec lists them. */
const VIEWS: readonly ArgumentChoice[] = ROWS.map(([word, description, detail]) =>
  messageChoice(word, { description, detail }, literals(word)),
);

/** The words `/float` takes besides the views. */
const FLOAT_WORDS: readonly ArgumentChoice[] = [
  messageChoice(
    'move',
    {
      description: 'commands.defs.float.choices.move.description',
      detail: 'commands.defs.float.choices.move.detail',
    },
    literals('move'),
  ),
  messageChoice(
    'size',
    {
      description: 'commands.defs.float.choices.size.description',
      detail: 'commands.defs.float.choices.size.detail',
    },
    literals('size'),
  ),
];

/** What `/vsplit` and `/split` take once the arguments {@link given} are typed: a view word first, then nothing. */
export function viewChoices(given: readonly string[]): readonly ArgumentChoice[] {
  return given.length === 0 ? VIEWS : [];
}

/** What `/float` takes once the arguments {@link given} are typed: a view word, `move` or `size` first, then nothing. */
export function floatChoices(given: readonly string[]): readonly ArgumentChoice[] {
  return given.length === 0 ? [...VIEWS, ...FLOAT_WORDS] : [];
}
