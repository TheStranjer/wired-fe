/**
 * Tests for the provider of declared argument choices (WFE-482): it ignores
 * the first word, takes a command by alias and behind `/as <account>`, leaves
 * a `//literal` line and an unknown or choice-less command alone, is asked
 * about the empty word after a space, filters by case-insensitive prefix,
 * lets a later position depend on the earlier words, hides a choice the
 * backend cannot do, and describes each choice with its description and detail.
 */
import { describe, expect, it } from 'vitest';

import { choice } from './argumentChoice';
import { argumentProvider } from './argumentProvider';
import type { ArgumentChoice, ChoiceContext } from './choiceTypes';
import { startCompletion } from './complete';
import { buildRegistry } from './registry';
import { suggestionView } from './suggest';
import type { CommandDefinition, Registry } from './types';
import { MASTODON_CAPABILITIES, WIRED_CAPABILITIES } from '../capabilities/testCapabilities';
import { initialAppState } from '../state/appState';

/** A command that does nothing, plus the fields in {@link more}. */
function define(name: string, more: Partial<CommandDefinition> = {}): CommandDefinition {
  return {
    name,
    usage: `/${name}`,
    summary: `Do ${name}`,
    run: async () => await Promise.resolve({ ok: true }),
    ...more,
  };
}

/** `/pick` (alias `/pk`): `red` and `Blue`, a `react` one only where reactions work, and `after` once a word is given. */
const PICK = define('pick', {
  aliases: ['pk'],
  choices: (given): readonly ArgumentChoice[] =>
    given.length === 0
      ? [
          choice(
            'red',
            () => 'The red one',
            () => 'Red, in detail',
          ),
          { word: 'Blue', description: 'The blue one' },
          {
            ...choice(
              'react',
              () => 'Reacts',
              () => 'Reacting',
            ),
            requires: 'emojiReactions',
          },
        ]
      : [{ word: 'after', description: `After ${given.join(' ')}` }],
});

/** The registry of {@link PICK}, a command without choices and a gated command. */
function registry(): Registry {
  const built = buildRegistry([PICK, define('plain')]);
  if (!built.ok) {
    throw new Error(built.error);
  }
  return built.value;
}

/** What the declarations may read, on a backend with {@link capabilities}. */
function contextOn(capabilities: ChoiceContext['capabilities']): ChoiceContext {
  return { capabilities, state: initialAppState() };
}

/** The provider over the fixture commands on Wired, which carries every flag. */
const PROVIDER = argumentProvider(registry(), contextOn(WIRED_CAPABILITIES));

/** What Tab would cycle through for {@link text} with the caret at its end. */
function candidates(text: string, provider = PROVIDER): readonly string[] {
  return startCompletion(text, text.length, [provider])?.state.candidates ?? [];
}

describe(argumentProvider, () => {
  it('declines the first word of the line', () => {
    expect(PROVIDER.accepts('/pi', true, '/pi')).toBe(false);
  });

  it('accepts a later word of a line that calls a command with choices, by name or alias', () => {
    expect(PROVIDER.accepts('r', false, '/pick r')).toBe(true);
    expect(PROVIDER.accepts('r', false, '/PK r')).toBe(true);
  });

  it('accepts after /as <account>', () => {
    expect(PROVIDER.accepts('r', false, '/as @me@wired.example /pick r')).toBe(true);
    expect(candidates('/as @me@wired.example /pick r')).toStrictEqual(['react', 'red']);
  });

  it('does not accept a //literal line, an unknown command, plain text or no line', () => {
    expect(PROVIDER.accepts('r', false, '//pick r')).toBe(false);
    expect(PROVIDER.accepts('r', false, '/nope r')).toBe(false);
    expect(PROVIDER.accepts('r', false, 'pick r')).toBe(false);
    expect(PROVIDER.accepts('r', false, '/as @me@wired.example')).toBe(false);
    expect(PROVIDER.accepts('r', false)).toBe(false);
  });

  it('leaves a handle, a tag and an emoji word to the providers of the buffers', () => {
    expect(PROVIDER.accepts('@la', false, '/pick @la')).toBe(false);
    expect(PROVIDER.accepts('#ru', false, '/pick red #ru')).toBe(false);
    expect(PROVIDER.accepts(':fl', false, '/pick :fl')).toBe(false);
  });

  it('does not accept a command that declares no choices', () => {
    expect(PROVIDER.accepts('x', false, '/plain x')).toBe(false);
    expect(PROVIDER.candidates('x', '/plain ')).toStrictEqual([]);
  });

  it('is asked about the empty word, so the list opens right after the space', () => {
    expect(PROVIDER.bare).toBe(true);
    expect(candidates('/pick ')).toStrictEqual(['Blue', 'react', 'red']);
  });

  it('filters by prefix in any case', () => {
    expect(candidates('/pick RE')).toStrictEqual(['react', 'red']);
    expect(candidates('/pick bl')).toStrictEqual(['Blue']);
    expect(candidates('/pick zzz')).toStrictEqual([]);
  });

  it('lets a later word depend on the ones before it', () => {
    expect(candidates('/pick red ')).toStrictEqual(['after']);
    expect(candidates('/pk red blue a')).toStrictEqual(['after']);
  });

  it('gives no candidates without the line before the word', () => {
    expect(PROVIDER.candidates('r')).toStrictEqual([]);
  });

  it('hides a choice whose flag the backend lacks, and any gated one while it is unknown', () => {
    const mastodon = argumentProvider(registry(), contextOn(MASTODON_CAPABILITIES));
    const unknown = argumentProvider(registry(), contextOn(null));

    expect(candidates('/pick ', mastodon)).toStrictEqual(['Blue', 'red']);
    expect(candidates('/pick ', unknown)).toStrictEqual(['Blue', 'red']);
  });
});

describe('the rows of argumentProvider', () => {
  it('describes a choice with its description and detail as they read now', () => {
    expect(PROVIDER.describe?.('red', '/pick ')).toStrictEqual({
      word: 'red',
      label: 'red',
      description: 'The red one',
      detail: 'Red, in detail',
    });
  });

  it('describes a choice without a detail by its description alone', () => {
    expect(PROVIDER.describe?.('Blue', '/pick ')).toStrictEqual({
      word: 'Blue',
      label: 'Blue',
      description: 'The blue one',
    });
  });

  it('describes by the words before, and says nothing of a word it does not offer', () => {
    expect(PROVIDER.describe?.('after', '/pick x ')).toMatchObject({ description: 'After x' });
    expect(PROVIDER.describe?.('after', '/pick ')).toBeUndefined();
    expect(PROVIDER.describe?.('red')).toBeUndefined();
  });

  it('fills the suggestion list with a row per choice', () => {
    const view = suggestionView({ text: '/pick re', cursor: 8 }, [PROVIDER], null);

    expect(view?.rows.map((row) => [row.label, row.description, row.detail])).toStrictEqual([
      ['react', 'Reacts', 'Reacting'],
      ['red', 'The red one', 'Red, in detail'],
    ]);
  });
});
