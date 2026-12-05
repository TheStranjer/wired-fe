/**
 * Tests for the reading place hotkeys (decision 22): `Ctrl+B Shift+p` in both
 * modes and `w p` in navigation are free and run `/place go`; `Ctrl+B p` stays
 * the previous desktop.
 */
import { describe, expect, it } from 'vitest';

import { buildKeymap } from './keymap';
import type { Keymap } from '../commands/bindingTypes';
import { loadDefinitions } from '../commands/definitions';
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

describe('the reading place hotkeys', () => {
  it('are taken by no other command and run /place go', () => {
    const keymap = shipped();
    const entry = { line: '/place go', prefill: false };

    expect(keymap.problems).toStrictEqual([]);
    expect(keymap.insert.get('Ctrl+b Shift+p')).toStrictEqual(entry);
    expect(keymap.navigation.get('Ctrl+b Shift+p')).toStrictEqual(entry);
    expect(keymap.navigation.get('w p')).toStrictEqual(entry);
    expect(keymap.insert.get('Ctrl+b p')?.line).toBe('/desktop prev');
  });
});
