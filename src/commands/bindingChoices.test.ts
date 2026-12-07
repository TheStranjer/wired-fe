/**
 * Tests for the argument choices of `/bind`, `/unbind` and `/binds` (WFE-487):
 * the two hotkey modes first, each described, and nothing for the chord or
 * the command line after them.
 */
import { describe, expect, it } from 'vitest';

import { argumentProvider } from './argumentProvider';
import { modeOf } from './bindingArgs';
import { type Provider, startCompletion } from './complete';
import { command as bind } from './defs/bind';
import { command as binds } from './defs/binds';
import { command as unbind } from './defs/unbind';
import { buildRegistry } from './registry';
import { initialAppState } from '../state/appState';
import { describedRow } from '../test/describedRow';

/** The provider over the real commands of this file. */
const PROVIDER: Provider = (() => {
  const built = buildRegistry([bind, binds, unbind]);
  if (!built.ok) {
    throw new Error(built.error);
  }
  return argumentProvider(built.value, { capabilities: null, state: initialAppState() });
})();

/** Every candidate Tab would cycle through for {@link text}. */
function candidates(text: string): readonly string[] {
  return startCompletion(text, text.length, [PROVIDER])?.state.candidates ?? [];
}

describe('/bind choices', () => {
  it('offers the modes first, and nothing for the chord', () => {
    expect(candidates('/bind ')).toStrictEqual(['insert', 'navigation']);
    expect(candidates('/bind n')).toStrictEqual(['navigation']);
    expect(candidates('/bind insert ')).toStrictEqual([]);
  });
});

describe('/unbind choices', () => {
  it('offers the modes first, and nothing for the chord', () => {
    expect(candidates('/unbind ')).toStrictEqual(['insert', 'navigation']);
    expect(candidates('/unbind i')).toStrictEqual(['insert']);
    expect(candidates('/unbind navigation ')).toStrictEqual([]);
  });
});

describe('/binds choices', () => {
  it('offers the modes first, also behind the alias, and nothing after one', () => {
    expect(candidates('/binds ')).toStrictEqual(['insert', 'navigation']);
    expect(candidates('/keys na')).toStrictEqual(['navigation']);
    expect(candidates('/binds insert ')).toStrictEqual([]);
  });
});

describe('the modes', () => {
  it('are the words the commands read as a mode', () => {
    for (const word of candidates('/bind ')) {
      expect(modeOf(word)).toBe(word);
    }
  });

  it('are described, each with a detail', () => {
    for (const command of ['/bind ', '/unbind ', '/binds ']) {
      expect(describedRow(PROVIDER, 'insert', command).description).toBe(
        'Keys that work while you type',
      );
      expect(describedRow(PROVIDER, 'navigation', command).description).toBe(
        'Keys that work when you are not typing',
      );
      expect(describedRow(PROVIDER, 'insert', command).detail).toMatch(/\S/u);
      expect(describedRow(PROVIDER, 'navigation', command).detail).toMatch(/\S/u);
    }
  });
});
