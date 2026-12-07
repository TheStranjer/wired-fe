/**
 * Tests for the argument choices of `/mute` (WFE-486): the duration presets
 * after the optional target, every one of them a word the parser accepts, and
 * nothing once a duration is typed.
 */
import { describe, expect, it } from 'vitest';

import { parseMuteDuration } from './accountToggle';
import { argumentProvider } from './argumentProvider';
import { type Provider, startCompletion } from './complete';
import { command as mute } from './defs/mute';
import { buildRegistry } from './registry';
import { initialAppState } from '../state/appState';

/** The provider over the real `/mute`. */
const PROVIDER: Provider = (() => {
  const built = buildRegistry([mute]);
  if (!built.ok) {
    throw new Error(built.error);
  }
  return argumentProvider(built.value, { capabilities: null, state: initialAppState() });
})();

/** Every candidate Tab would cycle through for {@link text}. */
function candidates(text: string): readonly string[] {
  return startCompletion(text, text.length, [PROVIDER])?.state.candidates ?? [];
}

describe('/mute choices', () => {
  const presets = ['1d', '1h', '30m', '6h', '7d'];

  it('offers the presets first, when the target is left out', () => {
    expect(candidates('/mute ')).toStrictEqual(presets);
    expect(candidates('/mute 3')).toStrictEqual(['30m']);
  });

  it('offers the presets after a handle or a label', () => {
    expect(candidates('/mute lain@wired.example ')).toStrictEqual(presets);
    expect(candidates('/mute a3 6')).toStrictEqual(['6h']);
  });

  it('offers nothing once a duration is typed', () => {
    expect(candidates('/mute 30m ')).toStrictEqual([]);
    expect(candidates('/mute a3 7d ')).toStrictEqual([]);
  });

  it('offers only words the parser accepts as a duration', () => {
    for (const word of presets) {
      const parsed = parseMuteDuration(word);

      expect(parsed.ok && parsed.value !== null).toBe(true);
    }
  });

  it('describes each preset by how long it mutes for', () => {
    const rows = presets.map((word) => PROVIDER.describe?.(word, '/mute ')?.description);

    expect(rows).toStrictEqual([
      'Mute for 1 day',
      'Mute for 1 hour',
      'Mute for 30 minutes',
      'Mute for 6 hours',
      'Mute for 7 days',
    ]);
  });

  it('says in a tooltip that other lengths work', () => {
    expect(PROVIDER.describe?.('30m', '/mute ')?.detail).toContain('45m');
  });
});
