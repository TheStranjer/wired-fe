/**
 * The scrobble keys: `Ctrl+B m` in both modes and `w m` in navigation run
 * `/scrobble`, free in the shipped keymap.
 */
import { describe, expect, it } from 'vitest';

import { buildKeymap } from './keymap';
import type { Keymap } from '../commands/bindingTypes';
import { loadDefinitions } from '../commands/definitions';
import { buildRegistry } from '../commands/registry';

/** The keymap the shipped defs folder produces, throwing when it fails. */
function shippedKeymap(): Keymap {
  const definitions = loadDefinitions();
  if (!definitions.ok) {
    throw new Error(definitions.error);
  }
  const registry = buildRegistry(definitions.value);
  if (!registry.ok) {
    throw new Error(registry.error);
  }
  return buildKeymap(registry.value);
}

describe('the scrobble keys', () => {
  it('run /scrobble, taking no key from another command', () => {
    const { insert, navigation, problems } = shippedKeymap();

    expect(problems).toStrictEqual([]);
    expect(insert.get('Ctrl+b m')?.line).toBe('/scrobble');
    expect(navigation.get('Ctrl+b m')?.line).toBe('/scrobble');
    expect(navigation.get('w m')?.line).toBe('/scrobble');
  });
});
