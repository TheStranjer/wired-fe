/**
 * More tests for the completion of `--flags` (WFE-485): a flag value the
 * backend cannot do is hidden, and the arguments a command's own `choices` see
 * have the flags and their words taken out.
 */
import { describe, expect, it } from 'vitest';

import { argumentProvider } from './argumentProvider';
import type { ChoiceContext } from './choiceTypes';
import { startCompletion } from './complete';
import { flagProvider } from './flagProvider';
import { buildRegistry } from './registry';
import type { CommandDefinition, Registry } from './types';
import { MASTODON_CAPABILITIES, WIRED_CAPABILITIES } from '../capabilities/testCapabilities';
import { initialAppState } from '../state/appState';

/** The registry of {@link definitions}. */
function registryOf(...definitions: readonly CommandDefinition[]): Registry {
  const built = buildRegistry(definitions);
  if (!built.ok) {
    throw new Error(built.error);
  }
  return built.value;
}

/** What the declarations may read: nobody signed in, no backend known. */
const CONTEXT: ChoiceContext = { capabilities: null, state: initialAppState() };

describe(flagProvider, () => {
  it('hides a flag whose backend feature is missing', () => {
    const gated: CommandDefinition = {
      name: 'gated',
      usage: '/gated',
      summary: 'Gated',
      run: async () => await Promise.resolve({ ok: true }),
      flags: [
        {
          flag: '--react',
          description: 'commands.flag_choices.in.description',
          values: () => [
            { word: 'a', description: 'A', requires: 'emojiReactions' },
            { word: 'b', description: 'B' },
          ],
        },
      ],
    };
    const registry = registryOf(gated);
    const on = (capabilities: ChoiceContext['capabilities']): readonly string[] => {
      const provider = flagProvider(registry, { ...CONTEXT, capabilities });
      return startCompletion('/gated --react ', 15, [provider])?.state.candidates ?? [];
    };

    expect(on(null)).toStrictEqual(['b']);
    expect(on(MASTODON_CAPABILITIES)).toStrictEqual(['b']);
    expect(on(WIRED_CAPABILITIES)).toStrictEqual(['a', 'b']);
  });
});

describe('flags beside positional choices', () => {
  it('takes flags and their words out of what the command sees as given', () => {
    const seen: (readonly string[])[] = [];
    const pick: CommandDefinition = {
      name: 'pick',
      usage: '/pick',
      summary: 'Pick',
      run: async () => await Promise.resolve({ ok: true }),
      choices: (given) => {
        seen.push(given);
        return [{ word: 'red', description: 'Red' }];
      },
      flags: [
        { flag: '--to', description: 'commands.flag_choices.in.description', values: () => [] },
        { flag: '--all', description: 'commands.flag_choices.multiple.description' },
      ],
    };
    const provider = argumentProvider(registryOf(pick), CONTEXT);

    expect(provider.candidates('r', '/pick --to x --all ')).toStrictEqual(['red']);
    expect(seen).toStrictEqual([[]]);
  });
});
