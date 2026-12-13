/**
 * `/discover [consent off|connected|learning | filter on|off | languages
 * <codes>]` (decision 6, decision 28): show or change the account's Connected
 * preferences. What it does is {@link discoverRun}'s business. It requires
 * `connectedSettings` rather than `connectedTimeline`, so it stays for someone
 * who turned Connected off and wants it back. It takes words, so it has no
 * hotkey.
 */

import { t } from '../../i18n/translate';
import { discoverChoices } from '../discoverChoices';
import { discoverRun } from '../discoverRun';
import type { CommandDefinition } from '../types';

/** The `/discover` definition. */
export const command: CommandDefinition = {
  name: 'discover',
  get usage(): string {
    return t('commands.defs.discover.usage');
  },
  get summary(): string {
    return t('commands.defs.discover.summary');
  },
  run: discoverRun(),
  runAs: async (account, args, context) => await discoverRun(account)(args, context),
  requires: 'connectedSettings',
  choices: discoverChoices,
};
