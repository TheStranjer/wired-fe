/**
 * The argument choices of `/theme` (WFE-487, decision 6): the themes of
 * ../state/settings, each described by the same text `/set theme` shows.
 * The definition declares {@link themeChoices} as `choices`;
 * ./argumentProvider turns it into completion.
 */

import { choice } from './argumentChoice';
import { firstChoices } from './choiceRows';
import { THEMES } from '../state/settings';
import { THEME_DOCS } from '../state/settingValueDocs';

/** The themes, in the order the settings list them. */
export const themeChoices = firstChoices(
  THEMES.map((theme) => choice(theme, () => THEME_DOCS[theme].description)),
);
