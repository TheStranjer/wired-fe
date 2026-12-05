/**
 * Tests for the report hotkey (decision 27): `Ctrl+B !` is free in both modes
 * and runs the bare `/report`, which only opens the dialog.
 */
import { describe, expect, it } from 'vitest';

import { buildKeymap } from './keymap';
import type { Keymap } from '../commands/bindingTypes';
import { loadDefinitions } from '../commands/definitions';
import { command } from '../commands/defs/report';
import { buildRegistry } from '../commands/registry';

/** The keymap of every shipped command. */
function shipped(): Keymap {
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

describe('the report hotkey', () => {
  it('is taken by no other command and runs /report in both modes', () => {
    const keymap = shipped();
    const entry = { line: `/${command.name}`, prefill: false };

    expect(keymap.problems).toStrictEqual([]);
    expect(keymap.insert.get('Ctrl+b !')).toStrictEqual(entry);
    expect(keymap.navigation.get('Ctrl+b !')).toStrictEqual(entry);
  });
});
