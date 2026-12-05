/**
 * The `--lang <code>` flag of the commands that post (WFE-467): the language of
 * that one post, as an ISO 639-1 code, or the word `none` to send none. It is
 * read at the start or the end of the arguments, so the words between are
 * never touched. Not `/lang`, which sets the language of WiredFE's own text.
 */

import { t } from '../i18n/translate';
import { isLanguageCode } from '../lib/languageCode';
import { type Result, err, ok } from '../lib/result';

/** `--lang` and the word after it, in front of everything else. */
const LEADING = /^\s*--lang(?!\S)(?:\s+(\S+))?/u;

/** `--lang` and the word after it, behind everything else. */
const TRAILING = /(?:^|\s)--lang(?:\s+(\S+))?\s*$/u;

/** The word that asks for no language at all. */
const NONE = 'none';

/** The arguments without the flag, and the language it asked for (`''` for none), if any. */
export type Languaged = { readonly rest: string; readonly language: string | undefined };

/** The language {@link word} asks for, or the refusal. */
function languageOf(word: string | undefined): Result<string, string> {
  if (word === NONE) {
    return ok('');
  }
  return word !== undefined && isLanguageCode(word)
    ? ok(word)
    : err(t('commands.lang_takes', { none: NONE }));
}

/** Cuts `--lang <code>` off {@link args}; untouched when there is none. */
export function splitLanguage(args: string): Result<Languaged, string> {
  const leading = LEADING.exec(args);
  const found = leading ?? TRAILING.exec(args);
  if (found === null) {
    return ok({ rest: args, language: undefined });
  }
  const language = languageOf(found[1]);
  if (!language.ok) {
    return language;
  }
  const rest =
    leading === null
      ? args.slice(0, found.index).trimEnd()
      : args.slice(found[0].length).trimStart();
  return ok({ rest, language: language.value });
}
