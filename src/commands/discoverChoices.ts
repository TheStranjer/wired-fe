/**
 * The argument choices of `/discover` (decision 6, decision 28): its forms
 * first, then the levels after `consent` or the switch after `filter`. The
 * codes after `languages` are the reader's to type.
 */

import { rowChoices } from './choiceRows';
import type { ArgumentChoice } from './choiceTypes';

/** The forms of `/discover`, in the order its usage names them. */
const FORMS: readonly ArgumentChoice[] = rowChoices([
  ['consent', 'commands.defs.discover.choices.consent.description'],
  ['filter', 'commands.defs.discover.choices.filter.description'],
  ['languages', 'commands.defs.discover.choices.languages.description'],
]);

/** What the second word may be, by the form in front of it. */
const SECOND: ReadonlyMap<string, readonly ArgumentChoice[]> = new Map([
  [
    'consent',
    rowChoices([
      ['off', 'commands.defs.discover.choices.off.description'],
      ['connected', 'commands.defs.discover.choices.connected.description'],
      ['learning', 'commands.defs.discover.choices.learning.description'],
    ]),
  ],
  [
    'filter',
    rowChoices([
      ['on', 'commands.defs.discover.choices.on.description'],
      ['off', 'commands.defs.discover.choices.filter_off.description'],
    ]),
  ],
]);

/** What `/discover` takes once the arguments {@link given} are typed. */
export function discoverChoices(given: readonly string[]): readonly ArgumentChoice[] {
  const [form, second] = given;
  if (form === undefined) {
    return FORMS;
  }
  return second === undefined ? (SECOND.get(form) ?? []) : [];
}
