/**
 * The literal words of a command's usage line (WFE-487): the ones a
 * `choices` declaration must offer. A usage is made of command syntax
 * (`wired/no-literal-user-text` lets it through), so a word is literal when it
 * stands in a list of alternatives (`a|b|c`), straight after a `/command`
 * (`/win move`, `/sync fallback`) or after a `|` that separates forms
 * (`/select next | prev`). Placeholders, `<…>` and `[…]`, `@handle`s and
 * `--flags` are not words of this kind; a placeholder that is spelled like a
 * word (`n|handle`) is the test's exception list to name.
 */

/** A word of lowercase letters, digits and hyphens, none of them joined to another word. */
const WORD = '[a-z][a-z0-9-]*(?![\\w-])';

/** Two or more words joined by `|`. */
const ALTERNATIVES = new RegExp(`(?<![\\w-])${WORD}(?:\\|${WORD})+`, 'gu');

/** The word right after a `/command` and a space. */
const AFTER_COMMAND = new RegExp(`(?<=/[a-z]+ )${WORD}`, 'gu');

/** The word right after a `|` that has a space on both sides. */
const AFTER_BAR = new RegExp(`(?<= \\| )${WORD}`, 'gu');

/** The literal words of {@link usage}, each once, in the order they are found. */
export function usageWords(usage: string): readonly string[] {
  const lists = [...usage.matchAll(ALTERNATIVES)].flatMap((found) => found[0].split('|'));
  const named = [...usage.matchAll(AFTER_COMMAND)].map((found) => found[0]);
  const barred = [...usage.matchAll(AFTER_BAR)].map((found) => found[0]);
  return [...new Set([...lists, ...named, ...barred])];
}
