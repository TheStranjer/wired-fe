/**
 * The shipped `/profile edit` keys (WFE-462, decision 6): `Ctrl+B E` in both
 * modes and `w e` in navigation mode run `/whois edit`.
 */
import { describe, expect, it } from 'vitest';

import { buildKeymap } from './keymap';
import { loadDefinitions } from '../commands/definitions';
import { buildRegistry } from '../commands/registry';
import type { Registry } from '../commands/types';

/** The shipped command registry, throwing when it fails to build. */
function shippedRegistry(): Registry {
  const definitions = loadDefinitions();
  if (!definitions.ok) {
    throw new Error(definitions.error);
  }
  const registry = buildRegistry(definitions.value);
  if (!registry.ok) {
    throw new Error(registry.error);
  }
  return registry.value;
}

describe('the /profile edit keys', () => {
  it('are Ctrl+B E in both modes and w e in navigation mode', () => {
    const registry = shippedRegistry();
    const keymap = buildKeymap(registry);
    const entry = { line: '/whois edit', prefill: false };

    expect(keymap.problems).toStrictEqual([]);
    expect(keymap.insert.get('Ctrl+b Shift+e')).toStrictEqual(entry);
    expect(keymap.navigation.get('Ctrl+b Shift+e')).toStrictEqual(entry);
    expect(keymap.navigation.get('w e')).toStrictEqual(entry);
    expect(registry.byName.get('profile')?.name).toBe('whois');
  });
});
