/**
 * `/default [home|local|federated|connected|trending]` (decision 6, decision
 * 28, WFE-501): show or choose the timeline the posting account starts on;
 * `/as <account> /default` does so for another account. What it does is
 * {@link defaultRun}'s business. It requires no flag: every server has home.
 * It takes an argument, so it has no hotkey; the command line is its way in,
 * as for `/set`.
 */

import { t } from '../../i18n/translate';
import { firstChoices, rowChoices } from '../choiceRows';
import { defaultRun } from '../defaultRun';
import type { CommandDefinition } from '../types';

/** The `/default` definition. */
export const command: CommandDefinition = {
  name: 'default',
  get usage(): string {
    return t('commands.defs.default.usage');
  },
  get summary(): string {
    return t('commands.defs.default.summary');
  },
  run: defaultRun(),
  runAs: async (account, args, context) => await defaultRun(account)(args, context),
  choices: firstChoices(
    rowChoices([
      ['home', 'commands.defs.default.choices.home.description'],
      ['local', 'commands.defs.default.choices.local.description'],
      ['federated', 'commands.defs.default.choices.federated.description'],
      ['connected', 'commands.defs.default.choices.connected.description'],
      ['trending', 'commands.defs.default.choices.trending.description'],
    ]),
  ),
};
