/**
 * `/filters [add <phrase> … | remove <phrase>|#<n>]` (alias `/filter`,
 * decision 6, WFE-457): the account's keyword filters. What it does is
 * {@link filtersRun}'s business. `Ctrl+B F` (and `w F` in navigation mode)
 * opens the window, as does the start menu's Filters row.
 */

import { t } from '../../i18n/translate';
import { filtersChoices } from '../editingChoices';
import { filtersRun } from '../filtersRun';
import { IN_FLAG } from '../placementFlag';
import { tmuxBindings } from '../tmuxBindings';
import type { CommandDefinition } from '../types';

/** The `/filters` definition. */
export const command: CommandDefinition = {
  name: 'filters',
  aliases: ['filter'],
  get usage(): string {
    return t('commands.defs.filters.usage');
  },
  get summary(): string {
    return t('commands.defs.filters.summary');
  },
  run: filtersRun(),
  runAs: async (account, args, context) => await filtersRun(account)(args, context),
  requires: 'filtersV1',
  bindings: [...tmuxBindings('Shift+f', ''), { mode: 'navigation', chord: 'w Shift+f', args: '' }],
  flags: [IN_FLAG],
  choices: filtersChoices,
};
