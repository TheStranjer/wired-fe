/**
 * Tests for the argument choices of `/sync` (WFE-487): the forms first, the
 * edits after `fallback`, each described, and nothing for the account or
 * after a form that takes no more.
 */
import { describe, expect, it } from 'vitest';

import { argumentProvider } from './argumentProvider';
import { type Provider, startCompletion } from './complete';
import { command as sync } from './defs/sync';
import { buildRegistry } from './registry';
import { initialAppState } from '../state/appState';
import { describedRow } from '../test/describedRow';

/** The provider over the real `/sync`. */
const PROVIDER: Provider = (() => {
  const built = buildRegistry([sync]);
  if (!built.ok) {
    throw new Error(built.error);
  }
  return argumentProvider(built.value, { capabilities: null, state: initialAppState() });
})();

/** Every candidate Tab would cycle through for {@link text}. */
function candidates(text: string): readonly string[] {
  return startCompletion(text, text.length, [PROVIDER])?.state.candidates ?? [];
}

describe('/sync choices', () => {
  it('offers the forms first', () => {
    expect(candidates('/sync ')).toStrictEqual(['fallback', 'now', 'off', 'on', 'primary']);
    expect(candidates('/sync p')).toStrictEqual(['primary']);
  });

  it('offers the edits after fallback, and nothing after an edit', () => {
    expect(candidates('/sync fallback ')).toStrictEqual(['add', 'rm', 'up']);
    expect(candidates('/sync fallback r')).toStrictEqual(['rm']);
    expect(candidates('/sync fallback add ')).toStrictEqual([]);
  });

  it('offers nothing after a form that takes no more, or for the primary account', () => {
    expect(candidates('/sync now ')).toStrictEqual([]);
    expect(candidates('/sync primary ')).toStrictEqual([]);
    expect(candidates('/sync primary a ')).toStrictEqual([]);
  });

  it('describes the forms', () => {
    expect(describedRow(PROVIDER, 'primary', '/sync ').description).toBe(
      'Choose the account that holds the desk',
    );
    expect(describedRow(PROVIDER, 'primary', '/sync ').detail).toContain('/sync primary');
    expect(describedRow(PROVIDER, 'fallback', '/sync ').description).toBe(
      'Edit the accounts tried after the primary',
    );
    expect(describedRow(PROVIDER, 'off', '/sync ').description).toBe('Switch sync off');
    expect(describedRow(PROVIDER, 'on', '/sync ').description).toBe('Switch sync on');
  });

  it('describes now and the edits after fallback', () => {
    expect(describedRow(PROVIDER, 'now', '/sync ').description).toBe(
      'Pull from the primary, then push, at once',
    );
    expect(describedRow(PROVIDER, 'add', '/sync fallback ').description).toBe(
      'Add an account to the fallbacks',
    );
    expect(describedRow(PROVIDER, 'rm', '/sync fallback ').description).toBe(
      'Remove an account from the fallbacks',
    );
    expect(describedRow(PROVIDER, 'up', '/sync fallback ').description).toBe(
      'Move a fallback closer to the primary',
    );
  });
});
