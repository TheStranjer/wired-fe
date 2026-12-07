/**
 * The argument choices of `/help` (WFE-487, decision 6): the topic pages of
 * ./helpTopics, each described. Command names are not offered here: the
 * reader types `/` and the command provider lists them.
 */

import { firstChoices, rowChoices } from './choiceRows';

/** The topics, in the order ./helpTopics lists them; a test keeps the two in step. */
export const helpChoices = firstChoices(
  rowChoices([
    ['layout', 'commands.defs.help.choices.layout.description'],
    ['feeds', 'commands.defs.help.choices.feeds.description'],
    ['sync', 'commands.defs.help.choices.sync.description'],
  ]),
);
