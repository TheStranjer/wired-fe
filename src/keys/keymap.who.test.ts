/** The `/who` key (WFE-458): `Shift+u` in navigation mode, free in the shipped keymap. */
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

describe('the /who key', () => {
  it('runs /who on the selection, taking no key from another command', () => {
    const { navigation, insert, problems } = shippedKeymap();

    expect(problems).toStrictEqual([]);
    expect(navigation.get('Shift+u')).toStrictEqual({ line: '/who', prefill: false });
    expect(insert.has('Shift+u')).toBe(false);
  });
});
