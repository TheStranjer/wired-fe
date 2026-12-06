/**
 * The argument choices of `/display` (WFE-484, decisions 6 and 15):
 * `/display ` takes a key or `reset`, a key takes its values, `reset` takes a
 * key. The words are the ones ./displayWords reads, so what completes is
 * exactly what the command accepts; ./argumentProvider turns the declarations
 * into completion.
 */

import { messageChoice } from './argumentChoice';
import type { ArgumentChoice } from './choiceTypes';
import { type DisplayKey, isDisplayKey } from './displayWords';
import { literals } from '../i18n/messages';

/** The keys a window can override, each described. */
const KEYS: readonly ArgumentChoice[] = [
  messageChoice(
    'density',
    {
      description: 'commands.defs.display.choices.density.description',
      detail: 'commands.defs.display.choices.density.detail',
    },
    literals('density', 'cards', 'lines'),
  ),
  messageChoice(
    'avatars',
    {
      description: 'commands.defs.display.choices.avatars.description',
      detail: 'commands.defs.display.choices.avatars.detail',
    },
    literals('avatars'),
  ),
  messageChoice(
    'images',
    {
      description: 'commands.defs.display.choices.images.description',
      detail: 'commands.defs.display.choices.images.detail',
    },
    literals('images'),
  ),
];

/** The word that clears the overrides of the window. */
const RESET: ArgumentChoice = messageChoice(
  'reset',
  {
    description: 'commands.defs.display.choices.reset.description',
    detail: 'commands.defs.display.choices.reset.detail',
  },
  literals('reset'),
);

/** The two densities. */
const DENSITY_VALUES: readonly ArgumentChoice[] = [
  messageChoice('cards', { description: 'commands.defs.display.choices.cards.description' }),
  messageChoice('lines', { description: 'commands.defs.display.choices.lines.description' }),
];

/** The words a switch takes, on first and off after. */
const SWITCH_VALUES: readonly ArgumentChoice[] = [
  messageChoice('on', { description: 'commands.defs.display.choices.on.description' }),
  messageChoice('true', { description: 'commands.defs.display.choices.true.description' }),
  messageChoice('yes', { description: 'commands.defs.display.choices.yes.description' }),
  messageChoice('off', { description: 'commands.defs.display.choices.off.description' }),
  messageChoice('false', { description: 'commands.defs.display.choices.false.description' }),
  messageChoice('no', { description: 'commands.defs.display.choices.no.description' }),
];

/** The values {@link key} takes. */
function valuesFor(key: DisplayKey): readonly ArgumentChoice[] {
  return key === 'density' ? DENSITY_VALUES : SWITCH_VALUES;
}

/** What follows the one word {@link first}: a key's values, or after `reset` the keys. */
function afterFirst(first: string): readonly ArgumentChoice[] {
  if (first === RESET.word) {
    return KEYS;
  }
  return isDisplayKey(first) ? valuesFor(first) : [];
}

/** What `/display` takes once the arguments {@link given} are typed: keys and `reset`, then a key's values, then nothing. */
export function displayChoices(given: readonly string[]): readonly ArgumentChoice[] {
  const [first, ...rest] = given;
  if (first === undefined) {
    return [...KEYS, RESET];
  }
  return rest.length === 0 ? afterFirst(first) : [];
}
