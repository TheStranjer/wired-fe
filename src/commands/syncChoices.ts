/**
 * The argument choices of `/sync` (WFE-487, decision 6, decision 17): its
 * forms first, then `add`, `rm` or `up` after `fallback`. The account after
 * `primary` and after those is the reader's to name. The definition declares
 * {@link syncChoices} as `choices`; ./argumentProvider turns it into
 * completion.
 */

import { rowChoices } from './choiceRows';
import type { ArgumentChoice } from './choiceTypes';

/** The forms of `/sync`, in the order its usage names them. */
const FORMS: readonly ArgumentChoice[] = rowChoices([
  [
    'primary',
    'commands.defs.sync.choices.primary.description',
    'commands.defs.sync.choices.primary.detail',
  ],
  ['fallback', 'commands.defs.sync.choices.fallback.description'],
  ['off', 'commands.defs.sync.choices.off.description'],
  ['on', 'commands.defs.sync.choices.on.description'],
  ['now', 'commands.defs.sync.choices.now.description'],
]);

/** What `fallback` edits the list with. */
const FALLBACK_EDITS: readonly ArgumentChoice[] = rowChoices([
  ['add', 'commands.defs.sync.choices.add.description'],
  ['rm', 'commands.defs.sync.choices.rm.description'],
  ['up', 'commands.defs.sync.choices.up.description'],
]);

/** What `/sync` takes once the arguments {@link given} are typed: a form, then the edit after `fallback`. */
export function syncChoices(given: readonly string[]): readonly ArgumentChoice[] {
  if (given.length === 0) {
    return FORMS;
  }
  return given.length === 1 && given[0] === 'fallback' ? FALLBACK_EDITS : [];
}
