/**
 * The argument choices of `/scheduled` and `/refresh` (WFE-486, decision 6):
 * `/scheduled ` takes `cancel` or `move`, whose row number and time are the
 * reader's, and `/refresh ` takes `all`. The definitions declare
 * {@link scheduledChoices} and {@link refreshChoices} as `choices`;
 * ./argumentProvider turns them into completion.
 */

import { messageChoice } from './argumentChoice';
import type { ArgumentChoice } from './choiceTypes';
import { literals } from '../i18n/messages';

/** The subcommands of `/scheduled`, in the order its usage names them. */
const SUBCOMMANDS: readonly ArgumentChoice[] = [
  messageChoice(
    'cancel',
    {
      description: 'commands.defs.scheduled.choices.cancel.description',
      detail: 'commands.defs.scheduled.choices.cancel.detail',
    },
    literals('cancel'),
  ),
  messageChoice(
    'move',
    {
      description: 'commands.defs.scheduled.choices.move.description',
      detail: 'commands.defs.scheduled.choices.move.detail',
    },
    literals('move'),
  ),
];

/** The one word `/refresh` takes. */
const ALL: readonly ArgumentChoice[] = [
  messageChoice(
    'all',
    {
      description: 'commands.defs.refresh.choices.all.description',
      detail: 'commands.defs.refresh.choices.all.detail',
    },
    literals('all'),
  ),
];

/** What `/scheduled` takes once the arguments {@link given} are typed: a subcommand first, then nothing. */
export function scheduledChoices(given: readonly string[]): readonly ArgumentChoice[] {
  return given.length === 0 ? SUBCOMMANDS : [];
}

/** What `/refresh` takes once the arguments {@link given} are typed: `all` first, then nothing. */
export function refreshChoices(given: readonly string[]): readonly ArgumentChoice[] {
  return given.length === 0 ? ALL : [];
}
