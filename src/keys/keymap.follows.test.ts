/**
 * The follow list keys (WFE-460): `Ctrl+B >` and `w >` run `/followers`,
 * `Ctrl+B <` and `w <` run `/following`, free in the shipped keymap.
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

describe('the follow list keys', () => {
  it.each([
    ['>', '/followers'],
    ['<', '/following'],
  ])('puts %s on %s, taking no key from another command', (key, line) => {
    const { insert, navigation, problems } = shippedKeymap();

    expect(problems).toStrictEqual([]);
    expect(insert.get(`Ctrl+b ${key}`)?.line).toBe(line);
    expect(navigation.get(`Ctrl+b ${key}`)?.line).toBe(line);
    expect(navigation.get(`w ${key}`)?.line).toBe(line);
  });
});
