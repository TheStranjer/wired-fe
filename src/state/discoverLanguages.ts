/**
 * The language codes of `/discover languages` (decision 28): what the reader
 * typed, read into the list the Connected language filter takes.
 */
import { type Result, err, ok } from '../lib/result';
import { wordsOf } from '../lib/words';

/** The most codes the server keeps. */
const MAX_LANGUAGES = 20;

/** An ISO 639-1 or 639-3 code, lowercase. */
const CODE = /^[a-z]{2,3}$/u;

/** Why a list of codes is refused. */
export type LanguagesError = 'badCode' | 'tooMany' | 'empty';

/** The refusals by name: tags for the caller to word, never shown as they are. */
const REFUSED = {
  badCode: 'badCode',
  tooMany: 'tooMany',
  empty: 'empty',
} as const satisfies Record<LanguagesError, LanguagesError>;

/** The words of {@link text}, split on commas and spaces, lowercased, each once. */
function codesIn(text: string): readonly string[] {
  return [...new Set(wordsOf(text.toLowerCase().replaceAll(',', ' ')))];
}

/** The first word of {@link text} that is no language code; undefined when all are. */
export function badLanguageCode(text: string): string | undefined {
  return codesIn(text).find((code) => !CODE.test(code));
}

/** The codes {@link text} names: at least one, at most 20, without duplicates. */
export function parseLanguages(text: string): Result<readonly string[], LanguagesError> {
  const codes = codesIn(text);
  if (codes.length === 0) {
    return err(REFUSED.empty);
  }
  if (badLanguageCode(text) !== undefined) {
    return err(REFUSED.badCode);
  }
  return codes.length > MAX_LANGUAGES ? err(REFUSED.tooMany) : ok(codes);
}
