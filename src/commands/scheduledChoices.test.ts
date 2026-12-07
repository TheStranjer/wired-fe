/**
 * Tests for the argument choices of `/scheduled` and `/refresh` (WFE-486):
 * the subcommands of the one and `all` for the other, each described, and
 * nothing for the row number, the time or a second argument.
 */
import { describe, expect, it } from 'vitest';

import { argumentProvider } from './argumentProvider';
import { type Provider, startCompletion } from './complete';
import { command as refresh } from './defs/refresh';
import { command as scheduled } from './defs/scheduled';
import { buildRegistry } from './registry';
import { initialAppState } from '../state/appState';

/** The provider over the real `/scheduled` and `/refresh`. */
const PROVIDER: Provider = (() => {
  const built = buildRegistry([scheduled, refresh]);
  if (!built.ok) {
    throw new Error(built.error);
  }
  return argumentProvider(built.value, { capabilities: null, state: initialAppState() });
})();

/** Every candidate Tab would cycle through for {@link text}. */
function candidates(text: string): readonly string[] {
  return startCompletion(text, text.length, [PROVIDER])?.state.candidates ?? [];
}

describe('/scheduled choices', () => {
  it('offers cancel and move first', () => {
    expect(candidates('/scheduled ')).toStrictEqual(['cancel', 'move']);
    expect(candidates('/scheduled m')).toStrictEqual(['move']);
  });

  it('offers nothing for the row number or the time', () => {
    expect(candidates('/scheduled cancel ')).toStrictEqual([]);
    expect(candidates('/scheduled move 1 ')).toStrictEqual([]);
  });

  it('describes both subcommands, each with a detail', () => {
    expect(PROVIDER.describe?.('cancel', '/scheduled ')?.description).toBe(
      'Cancel a scheduled post',
    );
    expect(PROVIDER.describe?.('cancel', '/scheduled ')?.detail).toContain('/scheduled cancel');
    expect(PROVIDER.describe?.('move', '/scheduled ')?.description).toBe(
      'Move a scheduled post to another time',
    );
    expect(PROVIDER.describe?.('move', '/scheduled ')?.detail).toContain('/scheduled move');
  });
});

describe('/refresh choices', () => {
  it('offers all first', () => {
    expect(candidates('/refresh ')).toStrictEqual(['all']);
    expect(candidates('/refresh a')).toStrictEqual(['all']);
  });

  it('offers nothing after all, or for a word that is not a prefix', () => {
    expect(candidates('/refresh all ')).toStrictEqual([]);
    expect(candidates('/refresh x')).toStrictEqual([]);
  });

  it('describes all', () => {
    expect(PROVIDER.describe?.('all', '/refresh ')?.description).toBe(
      'Catch up every window shown',
    );
    expect(PROVIDER.describe?.('all', '/refresh ')?.detail).toContain('/refresh all');
  });
});
