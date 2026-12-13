/**
 * Tests for the argument choices of the view commands (decision 6): the first
 * argument of the split commands completes to the view words, `/float` adds
 * `move` and `size`, and nothing else does.
 */
import { describe, expect, it } from 'vitest';

import { argumentProvider } from './argumentProvider';
import { startCompletion } from './complete';
import { command as float } from './defs/float';
import { command as split } from './defs/split';
import { command as vsplit } from './defs/vsplit';
import { buildRegistry } from './registry';
import { floatChoices, viewChoices } from './viewProvider';
import { VIEW_WORDS } from './viewSpec';
import { initialAppState } from '../state/appState';
import { describedRow } from '../test/describedRow';

/** The provider over the real `/vsplit`, `/split` and `/float`. */
const PROVIDER = (() => {
  const built = buildRegistry([vsplit, split, float]);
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

describe('view choices', () => {
  it('offers the views starting with the typed letters after either split command', () => {
    expect(candidates('/vsplit s')).toStrictEqual(['scheduled', 'search']);
    expect(candidates('/split t')).toStrictEqual(['tag', 'thread', 'trending']);
    expect(candidates('/vs w')).toStrictEqual(['whois', 'win']);
    expect(candidates('/sp n')).toStrictEqual(['notifications']);
  });

  it('offers every view word, and no other, right after the command', () => {
    expect(candidates('/vsplit ')).toStrictEqual(VIEW_WORDS.toSorted((a, b) => a.localeCompare(b)));
    expect(viewChoices([]).map((one) => one.word)).toStrictEqual(VIEW_WORDS);
  });

  it('completes in place with the word and a space', () => {
    expect(tab('/vsplit ho')).toBe('/vsplit home ');
  });

  it('matches any case of the command and the word', () => {
    expect(tab('/VSPLIT HO')).toBe('/VSPLIT home ');
  });

  it('offers nothing after the first argument, after another command or for the command itself', () => {
    expect(tab('/vsplit tag r')).toBeNull();
    expect(tab('/win h')).toBeNull();
    expect(tab('/vsplit')).toBeNull();
  });

  it('completes the views after /float, with its move and size words', () => {
    expect(candidates('/float m')).toStrictEqual(['move']);
    expect(candidates('/float s')).toStrictEqual(['scheduled', 'search', 'size']);
    expect(tab('/float ta')).toBe('/float tag ');
    expect(tab('/FLOAT SI')).toBe('/FLOAT size ');
    expect(floatChoices([]).map((one) => one.word)).toStrictEqual([...VIEW_WORDS, 'move', 'size']);
  });

  it('keeps move and size to /float, and offers nothing after its first argument', () => {
    expect(candidates('/vsplit m')).toStrictEqual([]);
    expect(tab('/float move 1')).toBeNull();
    expect(floatChoices(['move'])).toStrictEqual([]);
  });

  it('describes every view word, with a detail where it takes an argument', () => {
    for (const word of candidates('/float ')) {
      expect(describedRow(PROVIDER, word, '/float ').description).toMatch(/\S/u);
    }

    expect(describedRow(PROVIDER, 'home', '/vsplit ')).toStrictEqual({
      word: 'home',
      label: 'home',
      description: 'Your home timeline',
    });
    expect(describedRow(PROVIDER, 'tag', '/vsplit ').detail).toMatch(/\S/u);
    expect(describedRow(PROVIDER, 'move', '/float ').detail).toMatch(/\S/u);
    expect(describedRow(PROVIDER, 'size', '/float ').description).toMatch(/\S/u);
  });
});
