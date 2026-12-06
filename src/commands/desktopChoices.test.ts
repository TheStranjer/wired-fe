/**
 * Tests for the argument choices of `/desktop` and `/mvd` (decision 18):
 * `/desktop ` offers the forms, `/mvd <number> ` offers `follow`, and nowhere
 * else, each with a description and a detail from the catalog.
 */
import { describe, expect, it } from 'vitest';

import { argumentProvider } from './argumentProvider';
import { startCompletion } from './complete';
import { command as desktop } from './defs/desktop';
import { command as mvd } from './defs/mvd';
import { desktopChoices, mvdChoices } from './desktopChoices';
import { buildRegistry } from './registry';
import { initialAppState } from '../state/appState';

/** The provider over the real `/desktop` (and `/d`) and `/mvd`. */
const PROVIDER = (() => {
  const built = buildRegistry([desktop, mvd]);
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

describe('desktop choices', () => {
  it('offers the forms after /desktop and its alias', () => {
    expect(candidates('/desktop ')).toStrictEqual([
      'close',
      'list',
      'new',
      'next',
      'prev',
      'prune',
    ]);
    expect(candidates('/d n')).toStrictEqual(['new', 'next']);
  });

  it('completes a form word with Tab', () => {
    expect(tab('/desktop c')).toBe('/desktop close ');
    expect(tab('/desktop pru')).toBe('/desktop prune ');
  });

  it('matches any case of the command and the word', () => {
    expect(tab('/DESKTOP P')).toBe('/DESKTOP prev ');
  });

  it('offers follow after /mvd and a number', () => {
    expect(candidates('/mvd 3 f')).toStrictEqual(['follow']);
    expect(tab('/mvd 12 fo')).toBe('/mvd 12 follow ');
    expect(mvdChoices(['2']).map((one) => one.word)).toStrictEqual(['follow']);
  });

  it('offers nothing where a number or nothing goes', () => {
    expect(tab('/desktop close n')).toBeNull();
    expect(tab('/mvd f')).toBeNull();
    expect(tab('/mvd x f')).toBeNull();
    expect(tab('/mvd 3 follow f')).toBeNull();
    expect(tab('/win n')).toBeNull();
  });

  it('answers no choices past the position that takes one', () => {
    expect(desktopChoices(['close'])).toStrictEqual([]);
    expect(mvdChoices([])).toStrictEqual([]);
  });

  it('describes every word with a description and a detail', () => {
    const rows = ['list', 'next', 'prev', 'new', 'close', 'prune'].map((word) =>
      PROVIDER.describe?.(word, '/desktop '),
    );

    for (const row of rows) {
      expect(row?.description).not.toBe('');
      expect(row?.detail).toContain('/desktop');
    }
  });

  it('describes follow with a detail', () => {
    expect(PROVIDER.describe?.('follow', '/mvd 2 ')?.detail).toContain('/mvd');
  });
});
