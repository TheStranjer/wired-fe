/**
 * The shipped keymap binds navigation `Shift+z` to `/less` (decision 28)
 * without a conflict.
 */
import { describe, expect, it } from 'vitest';

import { buildKeymap } from './keymap';
import { loadDefinitions } from '../commands/definitions';
import { buildRegistry } from '../commands/registry';

describe('the shipped keymap', () => {
  it('binds navigation Shift+z to /less on the selected post', () => {
    const loaded = loadDefinitions();
    const built = loaded.ok ? buildRegistry(loaded.value) : loaded;
    const keymap = built.ok ? buildKeymap(built.value) : null;

    expect(keymap?.navigation.get('Shift+z')).toStrictEqual({ line: '/less', prefill: false });
    expect(keymap?.problems).toStrictEqual([]);
  });
});
