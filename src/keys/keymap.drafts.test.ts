/**
 * The shipped `/drafts` key (WFE-465, decision 6): `Ctrl+B D` runs it in both
 * modes and the keymap builds with no problems.
 */
import { describe, expect, it } from 'vitest';

import { buildKeymap } from './keymap';
import type { Keymap } from '../commands/bindingTypes';
import { loadDefinitions } from '../commands/definitions';
import { buildRegistry } from '../commands/registry';

/** The keymap the shipped defs folder produces, throwing when it fails. */
function shippedKeymap(): Keymap {
  const definitions = loadDefinitions();
  const registry = definitions.ok ? buildRegistry(definitions.value) : definitions;
  if (!registry.ok) {
    throw new Error(registry.error);
  }
  return buildKeymap(registry.value);
}

describe('the /drafts key', () => {
  it('is Ctrl+B D in both modes, with no keymap problems', () => {
    const { insert, navigation, problems } = shippedKeymap();
    const runs = { line: '/drafts', prefill: false };

    expect(problems).toStrictEqual([]);
    expect(insert.get('Ctrl+b Shift+d')).toStrictEqual(runs);
    expect(navigation.get('Ctrl+b Shift+d')).toStrictEqual(runs);
  });
});
