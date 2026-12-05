/**
 * The shipped key of /bookmarks (WFE-464): `Ctrl+B B` in both modes, taken by
 * no other command, with the keymap reporting no problem.
 */
import { describe, expect, it } from 'vitest';

import { appRegistry } from './registry';
import type { Registry } from '../commands/types';
import { buildKeymap } from '../keys/keymap';

/** The shipped registry, throwing when building it failed. */
function shipped(): Registry {
  const registry = appRegistry();
  if (!registry.ok) {
    throw new Error(registry.error);
  }
  return registry.value;
}

describe('the bookmarks key', () => {
  it('binds Ctrl+b Shift+b to /bookmarks in both modes without a clash', () => {
    const { insert, navigation, problems } = buildKeymap(shipped());
    const entry = { line: '/bookmarks', prefill: false };

    expect(problems).toStrictEqual([]);
    expect(insert.get('Ctrl+b Shift+b')).toStrictEqual(entry);
    expect(navigation.get('Ctrl+b Shift+b')).toStrictEqual(entry);
  });
});
