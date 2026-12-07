/**
 * The argument choices of `/bind`, `/unbind` and `/binds` (WFE-487, decision
 * 6): the first argument is one of the two hotkey modes. What follows them
 * (a chord, a command line) is the reader's own. The words are the ones
 * ./bindingArgs reads as a mode; ./argumentProvider turns the declaration
 * into completion.
 */

import { firstChoices, rowChoices } from './choiceRows';

/** What `/bind`, `/unbind` and `/binds` take: the mode first, then nothing. */
export const modeChoices = firstChoices(
  rowChoices([
    ['insert', 'commands.mode_choices.insert.description', 'commands.mode_choices.insert.detail'],
    [
      'navigation',
      'commands.mode_choices.navigation.description',
      'commands.mode_choices.navigation.detail',
    ],
  ]),
);
