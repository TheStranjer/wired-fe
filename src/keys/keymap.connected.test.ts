/**
 * The Connected keys (decision 28): `Ctrl+B C` shifted and `w C` run
 * `/connected`, free in the shipped keymap.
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

describe('the Connected keys', () => {
  it('puts shifted c on /connected, taking no key from another command', () => {
    const { insert, navigation, problems } = shippedKeymap();

    expect(problems).toStrictEqual([]);
    expect(insert.get('Ctrl+b Shift+c')?.line).toBe('/connected');
    expect(navigation.get('Ctrl+b Shift+c')?.line).toBe('/connected');
    expect(navigation.get('w Shift+c')?.line).toBe('/connected');
  });
});
