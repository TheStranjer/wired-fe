/**
 * The shipped keys of `/jump new` (decisions 6 and 21): `n` in navigation mode
 * and `Ctrl+B j` in both modes, free in each keymap.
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
    throw new Error(`loadDefinitions rejected the defs folder: ${definitions.error}`);
  }
  const registry = buildRegistry(definitions.value);
  if (!registry.ok) {
    throw new Error(`buildRegistry rejected the definitions: ${registry.error}`);
  }
  return buildKeymap(registry.value);
}

const ENTRY = { line: '/jump new', prefill: false };

describe('the jump keys', () => {
  it('run /jump new from n and Ctrl+b j', () => {
    const { insert, navigation, problems } = shippedKeymap();

    expect(navigation.get('n')).toStrictEqual(ENTRY);
    expect(navigation.get('Ctrl+b j')).toStrictEqual(ENTRY);
    expect(insert.get('Ctrl+b j')).toStrictEqual(ENTRY);
    expect(insert.has('n')).toBe(false);
    expect(problems).toStrictEqual([]);
  });
});
