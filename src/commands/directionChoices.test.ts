/**
 * Tests for the argument choices of `/focus` and `/swap` (decision 12): the
 * first argument offers the directions (and `next`, `prev` for `/focus`),
 * each described, and nowhere else.
 */
import { describe, expect, it } from 'vitest';

import { argumentProvider } from './argumentProvider';
import { startCompletion } from './complete';
import { command as focus } from './defs/focus';
import { command as swap } from './defs/swap';
import { directionOf, focusStepOf } from './directionWords';
import { buildRegistry } from './registry';
import { initialAppState } from '../state/appState';

/** The provider over the real `/focus` and `/swap`. */
const PROVIDER = (() => {
  const built = buildRegistry([focus, swap]);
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

describe('direction choices', () => {
  it('offers the directions and the cycling words after /focus', () => {
    expect(candidates('/focus ')).toStrictEqual(['down', 'left', 'next', 'prev', 'right', 'up']);
    expect(candidates('/focus l')).toStrictEqual(['left']);
    expect(candidates('/focus n')).toStrictEqual(['next']);
    expect(candidates('/focus p')).toStrictEqual(['prev']);
    expect(candidates('/focus d')).toStrictEqual(['down']);
  });

  it('offers only the directions after /swap', () => {
    expect(candidates('/swap ')).toStrictEqual(['down', 'left', 'right', 'up']);
    expect(candidates('/swap r')).toStrictEqual(['right']);
    expect(candidates('/swap n')).toStrictEqual([]);
  });

  it('writes the completed word into the line', () => {
    expect(tab('/swap u')).toBe('/swap up ');
  });

  it('matches any case of the command and the word', () => {
    expect(candidates('/FOCUS RI')).toStrictEqual(['right']);
  });

  it('offers nothing for a second argument', () => {
    expect(candidates('/focus left r')).toStrictEqual([]);
    expect(candidates('/swap left r')).toStrictEqual([]);
  });

  it('leaves other commands and the command word alone', () => {
    expect(PROVIDER.accepts('x', false, '/win x')).toBe(false);
    expect(tab('/focus')).toBeNull();
  });

  it('describes every word of both commands, each with a detail', () => {
    for (const line of ['/focus ', '/swap ']) {
      for (const word of candidates(line)) {
        const row = PROVIDER.describe?.(word, line);

        expect(row?.description).toMatch(/\S/u);
        expect(row?.detail).toMatch(/\S/u);
      }
    }
  });

  it('describes /focus left and /swap left in their own words', () => {
    expect(PROVIDER.describe?.('left', '/focus ')?.description).toBe('Focus the pane on the left');
    expect(PROVIDER.describe?.('left', '/swap ')?.description).toBe(
      'Swap with the pane on the left',
    );
  });

  it('declares exactly the words the commands read', () => {
    for (const word of candidates('/swap ')) {
      expect(directionOf(word)).not.toBeNull();
    }
    for (const word of candidates('/focus ')) {
      expect(focusStepOf(word)).not.toBeNull();
    }
  });
});
