/**
 * The suggestion-list row a provider shows for one candidate, for tests that
 * read its description or detail: a provider with no `describe`, or one that
 * has no row for the word, fails the test with a message instead of leaving an
 * optional chain at every use.
 */
import type { Described, Provider } from '../commands/complete';

/** The row {@link provider} describes {@link word} with, after the line text {@link before}. */
export function describedRow(provider: Provider, word: string, before: string): Described {
  const row = provider.describe?.(word, before);
  if (row === undefined) {
    throw new Error(`no row for ${word} after ${before}`);
  }
  return row;
}
