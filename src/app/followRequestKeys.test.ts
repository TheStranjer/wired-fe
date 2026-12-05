/**
 * The follow request hotkeys in the shipped keymap: they install without
 * displacing anything, `y` staying `/copy` in navigation mode.
 */
import { describe, expect, it } from 'vitest';

import { appRegistry } from './registry';
import type { Keymap } from '../commands/bindingTypes';
import { buildKeymap } from '../keys/keymap';

/** The keymap of the shipped commands; an empty one when they failed to load. */
function shippedKeymap(): Keymap {
  const built = appRegistry();
  if (!built.ok) {
    throw new Error(built.error);
  }
  return buildKeymap(built.value);
}

describe('the follow request hotkeys', () => {
  it('are free in both keysets', () => {
    const keymap = shippedKeymap();
    const chords = ['Ctrl+b Shift+r', 'Shift+y', 'Shift+n', 'y'];

    expect(keymap.problems).toStrictEqual([]);
    expect(keymap.insert.get('Ctrl+b Shift+r')?.line).toBe('/requests');
    expect(chords.map((chord) => keymap.navigation.get(chord)?.line)).toStrictEqual([
      '/requests',
      '/accept',
      '/reject',
      '/copy',
    ]);
  });
});
