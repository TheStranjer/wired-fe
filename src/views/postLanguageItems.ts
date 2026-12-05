/**
 * The rows of the post language menu (WFE-467): the default first, then the
 * languages WiredFE's own text comes in, then "Other…" and "None". Names are
 * the platform's, in the UI language. Pure.
 */

import { languageName } from '../i18n/languageLabels';
import type { Translate } from '../i18n/messages';
import { SUPPORTED_LOCALES } from '../i18n/supportedLocales';
import { twoLetterCode } from '../lib/languageCode';
import type { MenuItem } from '../ui/menuNav';

/** The row that asks for a code of its own. */
export const OTHER_ID = 'other';

/** The row that sends no language. */
export const NONE_ID = 'none';

/** What the rows depend on. */
export type LanguageRows = {
  /** The box's default code; `''` for none. */
  readonly fallback: string;
  /** The code the box holds now; `''` for none. */
  readonly value: string;
  readonly locale: string;
  readonly t: Translate;
};

/** The codes of the languages WiredFE's own text comes in. */
function uiCodes(): readonly string[] {
  return SUPPORTED_LOCALES.map((language) => String(twoLetterCode(language.code)));
}

/** The menu's rows, the ticked one being the box's own. */
export function postLanguageItems(rows: LanguageRows): readonly MenuItem[] {
  const { fallback, value, locale, t } = rows;
  const language = (code: string): MenuItem => ({
    id: code,
    label: `${code} — ${languageName(locale, code)}`,
    checked: code === value,
  });
  const none: MenuItem = {
    id: NONE_ID,
    label: t('views.post_language.none'),
    checked: value === '',
  };
  const other: MenuItem = { id: OTHER_ID, label: t('views.post_language.other') };
  const listed = uiCodes()
    .filter((code) => code !== fallback)
    .map(language);
  return fallback === '' ? [none, ...listed, other] : [language(fallback), ...listed, other, none];
}
