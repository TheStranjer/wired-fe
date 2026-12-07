/**
 * `/who [label] [favs|boosts|reactions]` (decision 6, WFE-458): see who
 * favourited, boosted or reacted to a post; favourites by default. `Shift+u`
 * ("users") asks about the selected post in navigation mode, and so do the
 * tallies of a card and its `⋯` rows. What it does is
 * {@link engagementRun}'s business.
 */

import { t } from '../../i18n/translate';
import { engagementRun } from '../engagementRun';
import { whoChoices } from '../lookupChoices';
import { IN_FLAG } from '../placementFlag';
import type { CommandDefinition } from '../types';

/** The `/who` definition. */
export const command: CommandDefinition = {
  name: 'who',
  get usage(): string {
    return t('commands.defs.who.usage');
  },
  get summary(): string {
    return t('commands.defs.who.summary');
  },
  run: engagementRun(),
  // `/as <account> /who …` reads the lists through that account.
  runAs: async (account, args, context) => await engagementRun(account)(args, context),
  bindings: [{ mode: 'navigation', chord: 'Shift+u', args: '' }],
  choices: whoChoices,
  flags: [IN_FLAG],
};
