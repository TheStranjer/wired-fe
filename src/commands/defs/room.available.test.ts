/**
 * Tests for the room commands in the real registry (WFE-372): `/join`,
 * `/part` (and `/leave`) and `/rooms` take the names `/tag` and `/close` gave
 * up without a clash, exist for an account whose instance has the `matrix`
 * capability, and are hidden from one without it, where typing one says why.
 */
import { describe, expect, it } from 'vitest';

import { MASTODON_CAPABILITIES } from '../../capabilities/testCapabilities';
import { initialAppState } from '../../state/appState';
import { appReducer } from '../../state/reducer';
import { accountOn, signedInOn } from '../../test/backendSessions';
import { fakeCommandContext } from '../../test/commandContext';
import { MATRIX_PROFILE } from '../../test/matrixSession';
import { availableCommands, unavailableRefusal } from '../available';
import { loadDefinitions } from '../definitions';
import { buildRegistry } from '../registry';
import type { Registry } from '../types';

const WORDS = ['join', 'part', 'leave', 'rooms'];

/** The registry of every command the app ships. */
function everything(): Registry {
  const loaded = loadDefinitions();
  const built = loaded.ok ? buildRegistry(loaded.value) : loaded;
  if (!built.ok) {
    throw new Error(built.error);
  }
  return built.value;
}

describe('the room commands', () => {
  it('are in the registry beside /tag and /close, which gave up /join and /part', () => {
    const { byName } = everything();

    expect(WORDS.map((word) => byName.get(word)?.name)).toStrictEqual([
      'join',
      'part',
      'part',
      'rooms',
    ]);
    expect(byName.get('t')?.name).toBe('tag');
    expect(byName.get('close')?.name).toBe('close');
  });

  it('exist for an account whose instance offers Matrix', () => {
    const available = availableCommands(everything(), {
      signedIn: true,
      capabilities: MATRIX_PROFILE.capabilities,
    });

    expect(WORDS.every((word) => available.byName.has(word))).toBe(true);
  });

  it('are hidden from an account whose instance does not, and typing one says why', () => {
    const available = availableCommands(everything(), {
      signedIn: true,
      capabilities: MASTODON_CAPABILITIES,
    });
    const account = accountOn('https://mastodon.test', 'alice@mastodon.test');
    const state = signedInOn(account, MASTODON_CAPABILITIES).reduce(appReducer, initialAppState());
    const context = fakeCommandContext({ registry: available, state });

    expect(WORDS.some((word) => available.byName.has(word))).toBe(false);
    expect(WORDS.every((word) => available.hidden?.has(word) === true)).toBe(true);
    expect(unavailableRefusal(context, 'join')).toBe(
      "@alice@mastodon.test's server (Mastodon) doesn't offer Matrix",
    );
  });
});
