/**
 * The language codes a post may carry (WFE-467): ISO 639-1, two lowercase
 * letters. Mastodon rejects anything else with 422, so a code from elsewhere
 * (a server's post, the UI language) is reduced to this shape or dropped.
 */

/** Exactly two lowercase letters. */
const CODE = /^[a-z]{2}$/u;

/** A tag's first `-` or `_` and everything after it. */
const SUBTAGS = /[-_].*$/su;

/** Whether {@link text} is a two-letter code as typed. */
export function isLanguageCode(text: string): boolean {
  return CODE.test(text);
}

/** The two-letter code of {@link tag} (`zh-Hans` is `zh`); null when it has none. */
export function twoLetterCode(tag: string | null | undefined): string | null {
  const primary = (tag ?? '').toLowerCase().replace(SUBTAGS, '');
  return isLanguageCode(primary) ? primary : null;
}
