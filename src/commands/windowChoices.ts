/**
 * The argument choices of the commands that move around the desktop and its
 * windows (WFE-487, decision 6): `/win`, `/resize`, `/tab`, `/select`,
 * `/jump` and `/place`. Each takes its words first; what follows them (a
 * number, an amount, a time) is the reader's own, so nothing completes there.
 * The definitions declare the functions as `choices`; ./argumentProvider turns
 * them into completion.
 */

import { firstChoices, rowChoices } from './choiceRows';

/** The forms of `/win`, in the order its usage names them. */
export const winChoices = firstChoices(
  rowChoices([
    ['next', 'commands.defs.win.choices.next.description'],
    ['prev', 'commands.defs.win.choices.prev.description'],
    ['move', 'commands.defs.win.choices.move.description', 'commands.defs.win.choices.move.detail'],
    ['list', 'commands.defs.win.choices.list.description'],
  ]),
);

/** The two edges `/resize` works on. */
export const resizeChoices = firstChoices(
  rowChoices([
    [
      'width',
      'commands.defs.resize.choices.width.description',
      'commands.defs.resize.choices.width.detail',
    ],
    [
      'height',
      'commands.defs.resize.choices.height.description',
      'commands.defs.resize.choices.height.detail',
    ],
  ]),
);

/** The two ways `/tab` steps. */
export const tabChoices = firstChoices(
  rowChoices([
    ['next', 'commands.defs.tab.choices.next.description'],
    ['prev', 'commands.defs.tab.choices.prev.description'],
  ]),
);

/** The moves `/select` makes besides selecting a post by its label. */
export const selectChoices = firstChoices(
  rowChoices([
    ['next', 'commands.defs.select.choices.next.description'],
    ['prev', 'commands.defs.select.choices.prev.description'],
    ['first', 'commands.defs.select.choices.first.description'],
    ['last', 'commands.defs.select.choices.last.description'],
    ['none', 'commands.defs.select.choices.none.description'],
  ]),
);

/** The one word `/jump` takes. */
export const jumpChoices = firstChoices(
  rowChoices([
    ['new', 'commands.defs.jump.choices.new.description', 'commands.defs.jump.choices.new.detail'],
  ]),
);

/** The one word `/place` takes. */
export const placeChoices = firstChoices(
  rowChoices([
    ['go', 'commands.defs.place.choices.go.description', 'commands.defs.place.choices.go.detail'],
  ]),
);
