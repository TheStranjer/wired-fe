/**
 * The argument choices of `/filters` and `/recipients` (WFE-487, decision 6):
 * the subcommands each takes first. The phrase, the filter number and the
 * recipient after them are the reader's own, so nothing completes there. The
 * definitions declare the functions as `choices`; ./argumentProvider turns
 * them into completion.
 */

import { firstChoices, rowChoices } from './choiceRows';

/** The subcommands of `/filters`; no word lists the filters. */
export const filtersChoices = firstChoices(
  rowChoices([
    ['add', 'commands.defs.filters.choices.add.description'],
    [
      'remove',
      'commands.defs.filters.choices.remove.description',
      'commands.defs.filters.choices.remove.detail',
    ],
  ]),
);

/** The subcommands of `/recipients`, in the order its usage names them. */
export const recipientsChoices = firstChoices(
  rowChoices([
    ['list', 'commands.defs.recipients.choices.list.description'],
    ['rm', 'commands.defs.recipients.choices.rm.description'],
    ['add', 'commands.defs.recipients.choices.add.description'],
  ]),
);
