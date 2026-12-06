/**
 * The argument choices of `/focus` and `/swap` (WFE-484, decisions 6 and 12):
 * both take a direction word first, `/focus` also `next` and `prev` to cycle.
 * The words are the ones ./directionWords reads, so what completes is exactly
 * what the commands accept; ./argumentProvider turns the declarations into
 * completion.
 */

import { messageChoice } from './argumentChoice';
import type { ArgumentChoice } from './choiceTypes';
import { literals } from '../i18n/messages';

/** The directions `/focus` takes, in the order its usage names them. */
const FOCUS_DIRECTIONS: readonly ArgumentChoice[] = [
  messageChoice(
    'left',
    {
      description: 'commands.defs.focus.choices.left.description',
      detail: 'commands.defs.focus.choices.left.detail',
    },
    literals('left', 'h'),
  ),
  messageChoice(
    'right',
    {
      description: 'commands.defs.focus.choices.right.description',
      detail: 'commands.defs.focus.choices.right.detail',
    },
    literals('right', 'l'),
  ),
  messageChoice(
    'up',
    {
      description: 'commands.defs.focus.choices.up.description',
      detail: 'commands.defs.focus.choices.up.detail',
    },
    literals('up', 'k'),
  ),
  messageChoice(
    'down',
    {
      description: 'commands.defs.focus.choices.down.description',
      detail: 'commands.defs.focus.choices.down.detail',
    },
    literals('down', 'j'),
  ),
  messageChoice(
    'next',
    {
      description: 'commands.defs.focus.choices.next.description',
      detail: 'commands.defs.focus.choices.next.detail',
    },
    literals('next'),
  ),
  messageChoice(
    'prev',
    {
      description: 'commands.defs.focus.choices.prev.description',
      detail: 'commands.defs.focus.choices.prev.detail',
    },
    literals('prev'),
  ),
];

/** The directions `/swap` takes, in the order its usage names them. */
const SWAP_DIRECTIONS: readonly ArgumentChoice[] = [
  messageChoice(
    'left',
    {
      description: 'commands.defs.swap.choices.left.description',
      detail: 'commands.defs.swap.choices.left.detail',
    },
    literals('left', 'h'),
  ),
  messageChoice(
    'right',
    {
      description: 'commands.defs.swap.choices.right.description',
      detail: 'commands.defs.swap.choices.right.detail',
    },
    literals('right', 'l'),
  ),
  messageChoice(
    'up',
    {
      description: 'commands.defs.swap.choices.up.description',
      detail: 'commands.defs.swap.choices.up.detail',
    },
    literals('up', 'k'),
  ),
  messageChoice(
    'down',
    {
      description: 'commands.defs.swap.choices.down.description',
      detail: 'commands.defs.swap.choices.down.detail',
    },
    literals('down', 'j'),
  ),
];

/** What `/focus` takes once the arguments {@link given} are typed: a direction or `next`/`prev` first, then nothing. */
export function focusChoices(given: readonly string[]): readonly ArgumentChoice[] {
  return given.length === 0 ? FOCUS_DIRECTIONS : [];
}

/** What `/swap` takes once the arguments {@link given} are typed: a direction first, then nothing. */
export function swapChoices(given: readonly string[]): readonly ArgumentChoice[] {
  return given.length === 0 ? SWAP_DIRECTIONS : [];
}
