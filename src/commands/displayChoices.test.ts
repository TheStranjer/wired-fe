/**
 * Tests for the argument choices of `/display` (decision 15): after
 * `/display ` Tab offers the keys and `reset`, after a key its values, after
 * `reset` the keys, and nowhere else, each word described.
 */
import { describe, expect, it } from 'vitest';

import { argumentProvider } from './argumentProvider';
import { BOOLEAN_MEANINGS } from './booleanWords';
import { startCompletion } from './complete';
import { command as display } from './defs/display';
import { displayChoices } from './displayChoices';
import { DISPLAY_KEYS, valuesOf } from './displayWords';
import { buildRegistry } from './registry';
import { initialAppState } from '../state/appState';

/** The provider over the real `/display`. */
const PROVIDER = (() => {
  const built = buildRegistry([display]);
  if (!built.ok) {
    throw new Error(built.error);
  }
  return argumentProvider(built.value, { capabilities: null, state: initialAppState() });
})();

/** What Tab writes for {@link text} with the cursor at its end, or null. */
function tab(text: string): string | null {
  return startCompletion(text, text.length, [PROVIDER])?.text ?? null;
}

/** Every candidate Tab would cycle through for {@link text}. */
function candidates(text: string): readonly string[] {
  return startCompletion(text, text.length, [PROVIDER])?.state.candidates ?? [];
}

describe('display choices', () => {
  it('offers the keys and reset for the first argument', () => {
    expect(candidates('/display ')).toStrictEqual(['avatars', 'density', 'images', 'reset']);
    expect(candidates('/display r')).toStrictEqual(['reset']);
    expect(candidates('/display a')).toStrictEqual(['avatars']);
    expect(tab('/display d')).toBe('/display density ');
  });

  it('offers a key’s values after the key', () => {
    expect(candidates('/display density l')).toStrictEqual(['lines']);
    expect(candidates('/display density c')).toStrictEqual(['cards']);
    expect(candidates('/display avatars o')).toStrictEqual(['off', 'on']);
    expect(candidates('/display images f')).toStrictEqual(['false']);
  });

  it('offers exactly the values the command takes', () => {
    for (const key of DISPLAY_KEYS) {
      expect(displayChoices([key]).map((one) => one.word)).toStrictEqual(valuesOf(key));
    }

    expect(valuesOf('images')).toStrictEqual([...BOOLEAN_MEANINGS.keys()]);
  });

  it('offers the keys after reset', () => {
    expect(candidates('/display reset ')).toStrictEqual(['avatars', 'density', 'images']);
    expect(candidates('/display reset i')).toStrictEqual(['images']);
  });

  it('matches any case of the command and the word', () => {
    expect(tab('/DISPLAY D')).toBe('/DISPLAY density ');
  });

  it('offers nothing after a key it does not know or past the second word', () => {
    expect(tab('/display theme l')).toBeNull();
    expect(tab('/display density lines l')).toBeNull();
    expect(tab('/display reset density i')).toBeNull();
  });

  it('leaves the command word and other commands alone', () => {
    expect(tab('/disp')).toBeNull();
    expect(tab('/set d')).toBeNull();
  });

  it('describes keys with a detail and values with a description', () => {
    expect(PROVIDER.describe?.('density', '/display ')).toMatchObject({
      word: 'density',
      description: 'How posts are drawn here',
    });
    expect(PROVIDER.describe?.('density', '/display ')?.detail).toMatch(/\S/u);
    expect(PROVIDER.describe?.('reset', '/display ')?.detail).toMatch(/\S/u);
    expect(PROVIDER.describe?.('lines', '/display density ')).toStrictEqual({
      word: 'lines',
      label: 'lines',
      description: 'One line per post, as in IRC',
    });
  });

  it('describes every word of every position', () => {
    for (const line of ['/display ', '/display density ', '/display avatars ', '/display reset ']) {
      for (const word of candidates(line)) {
        expect(PROVIDER.describe?.(word, line)?.description).toMatch(/\S/u);
      }
    }
  });
});
