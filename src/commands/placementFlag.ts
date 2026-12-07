/**
 * The `--in <placement>` flag (decisions 6 and 13, WFE-485): the one spec of
 * it, which ./openWindowRun builds its pattern from and the commands that open
 * a window list in their `flags`. Its values are the placements, described as
 * `/set replyIn` describes them (src/state/settingValueDocs).
 */

import type { ArgumentChoice, FlagSpec } from './choiceTypes';
import { PLACEMENTS } from '../state/placement';
import { PLACEMENT_DOCS } from '../state/settingValueDocs';

/** The placements as the words `--in` takes, each described as `/set replyIn` describes it. */
function placementChoices(): readonly ArgumentChoice[] {
  return PLACEMENTS.map((word) => ({ word, ...PLACEMENT_DOCS[word] }));
}

/** `--in <here|vsplit|split|float|hidden>`: where the window the command opens goes. */
export const IN_FLAG: FlagSpec = {
  flag: '--in',
  description: 'commands.flag_choices.in.description',
  detail: 'commands.flag_choices.in.detail',
  values: placementChoices,
};
