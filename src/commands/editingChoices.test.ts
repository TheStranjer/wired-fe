/**
 * Tests for the argument choices of `/filters` and `/recipients` (WFE-487):
 * the subcommands first, each described, and nothing for the phrase, the
 * number or the recipient after them.
 */
import { describe, expect, it } from 'vitest';

import { argumentProvider } from './argumentProvider';
import { type Provider, startCompletion } from './complete';
import { command as filters } from './defs/filters';
import { command as recipients } from './defs/recipients';
import { buildRegistry } from './registry';
import { initialAppState } from '../state/appState';
import { describedRow } from '../test/describedRow';

/** The provider over the real commands of this file. */
const PROVIDER: Provider = (() => {
  const built = buildRegistry([filters, recipients]);
  if (!built.ok) {
    throw new Error(built.error);
  }
  return argumentProvider(built.value, { capabilities: null, state: initialAppState() });
})();

/** Every candidate Tab would cycle through for {@link text}. */
function candidates(text: string): readonly string[] {
  return startCompletion(text, text.length, [PROVIDER])?.state.candidates ?? [];
}

describe('/filters choices', () => {
  it('offers add and remove first, also behind the alias, and nothing after them', () => {
    expect(candidates('/filters ')).toStrictEqual(['add', 'remove']);
    expect(candidates('/filter r')).toStrictEqual(['remove']);
    expect(candidates('/filters add ')).toStrictEqual([]);
  });

  it('describes both words', () => {
    expect(describedRow(PROVIDER, 'add', '/filters ').description).toBe('Add a keyword filter');
    expect(describedRow(PROVIDER, 'remove', '/filters ').description).toBe(
      'Remove a filter by its phrase or number',
    );
    expect(describedRow(PROVIDER, 'remove', '/filters ').detail).toContain('/filters remove');
  });
});

describe('/recipients choices', () => {
  it('offers the subcommands first, and nothing after them', () => {
    expect(candidates('/recipients ')).toStrictEqual(['add', 'list', 'rm']);
    expect(candidates('/recipients l')).toStrictEqual(['list']);
    expect(candidates('/recipients rm ')).toStrictEqual([]);
  });

  it('describes each subcommand', () => {
    expect(describedRow(PROVIDER, 'add', '/recipients ').description).toBe(
      'Address the reply to someone again',
    );
    expect(describedRow(PROVIDER, 'list', '/recipients ').description).toBe(
      'Show everyone the reply can go to',
    );
    expect(describedRow(PROVIDER, 'rm', '/recipients ').description).toBe(
      'Leave someone out of the reply',
    );
  });
});
