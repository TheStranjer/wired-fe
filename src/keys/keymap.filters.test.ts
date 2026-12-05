/**
 * The filters keys (WFE-457): `Ctrl+B F` and `w F` run `/filters`, free in the
 * shipped keymap.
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

describe('the filters keys', () => {
  it('puts shifted f on /filters, taking no key from another command', () => {
    const { insert, navigation, problems } = shippedKeymap();

    expect(problems).toStrictEqual([]);
    expect(insert.get('Ctrl+b Shift+f')?.line).toBe('/filters');
    expect(navigation.get('Ctrl+b Shift+f')?.line).toBe('/filters');
    expect(navigation.get('w Shift+f')?.line).toBe('/filters');
    expect(navigation.get('Shift+f')?.line).toBe('/follow');
  });
});
