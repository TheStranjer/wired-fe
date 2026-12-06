/**
 * The argument choices of `/notifications` and its aliases (WFE-484, decision
 * 6): the first argument is a filter or a cycling word, and `reactions` is
 * offered only where the instance behind the focused window has them. The
 * words are the ones src/lib/notificationFilter lists, so what completes is
 * exactly what the command accepts; ./argumentProvider turns the declaration
 * into completion.
 */

import { messageChoice } from './argumentChoice';
import type { ArgumentChoice, ChoiceContext } from './choiceTypes';
import { literals } from '../i18n/messages';
import { offersReactions } from '../state/notificationFilter';

/** The filters, then the cycling words, in the order the usage names them. */
const WORDS: readonly ArgumentChoice[] = [
  messageChoice('all', { description: 'commands.defs.notifications.choices.all.description' }),
  messageChoice('mentions', {
    description: 'commands.defs.notifications.choices.mentions.description',
  }),
  messageChoice('boosts', {
    description: 'commands.defs.notifications.choices.boosts.description',
  }),
  messageChoice('favourites', {
    description: 'commands.defs.notifications.choices.favourites.description',
  }),
  messageChoice('follows', {
    description: 'commands.defs.notifications.choices.follows.description',
  }),
  messageChoice('polls', { description: 'commands.defs.notifications.choices.polls.description' }),
  messageChoice(
    'reactions',
    {
      description: 'commands.defs.notifications.choices.reactions.description',
      detail: 'commands.defs.notifications.choices.reactions.detail',
    },
    literals('reactions'),
  ),
  messageChoice(
    'next',
    {
      description: 'commands.defs.notifications.choices.next.description',
      detail: 'commands.defs.notifications.choices.next.detail',
    },
    literals('next'),
  ),
  messageChoice(
    'prev',
    {
      description: 'commands.defs.notifications.choices.prev.description',
      detail: 'commands.defs.notifications.choices.prev.detail',
    },
    literals('prev'),
  ),
];

/**
 * What `/notifications` takes once the arguments {@link given} are typed: a
 * filter or cycling word first, then nothing. `reactions` is left out unless
 * the instance behind the active window offers them (read from {@link context}).
 */
export function notificationChoices(
  given: readonly string[],
  context: ChoiceContext,
): readonly ArgumentChoice[] {
  if (given.length > 0) {
    return [];
  }
  const reactions = offersReactions(context.state, context.state.windows.activeId);
  return WORDS.filter((one) => one.word !== 'reactions' || reactions);
}
