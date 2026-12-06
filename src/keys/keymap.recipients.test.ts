/**
 * The shipped `/recipients` keys (WFE-478, decision 6): `Shift+t` in navigation
 * mode and `Ctrl+B T` in both modes open the focused reply composer's list of
 * recipients; no other default binding is displaced, the keymap builds with no
 * problems and `/binds` lists them.
 */
import { describe, expect, it, vi } from 'vitest';

import { buildKeymap } from './keymap';
import type { Keymap } from '../commands/bindingTypes';
import { loadDefinitions } from '../commands/definitions';
import { command as binds } from '../commands/defs/binds';
import { buildRegistry } from '../commands/registry';
import type { CommandContext } from '../commands/types';
import { fakeCommandContext } from '../test/commandContext';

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

const RUNS_RECIPIENTS = { line: '/recipients', prefill: false };

describe('the /recipients keys', () => {
  it('build a keymap with no problems', () => {
    expect(shippedKeymap().problems).toStrictEqual([]);
  });

  it('bind Shift+t in navigation mode only', () => {
    const { insert, navigation } = shippedKeymap();

    expect(navigation.get('Shift+t')).toStrictEqual(RUNS_RECIPIENTS);
    expect(insert.has('Shift+t')).toBe(false);
  });

  it('bind Ctrl+b Shift+t in both modes', () => {
    const { insert, navigation } = shippedKeymap();

    expect(insert.get('Ctrl+b Shift+t')).toStrictEqual(RUNS_RECIPIENTS);
    expect(navigation.get('Ctrl+b Shift+t')).toStrictEqual(RUNS_RECIPIENTS);
  });

  it('are listed by /binds', async () => {
    const print = vi.fn<CommandContext['print']>();
    const keys: CommandContext['keys'] = {
      parseChord: (text) => text,
      blocksTyping: () => false,
      keymap: shippedKeymap(),
    };

    await binds.run('', fakeCommandContext({ print, keys }));

    const lines = print.mock.calls.map(([text]) => text);

    expect(lines).toContain('  Shift+t  /recipients');
    expect(lines.filter((line) => line === '  Ctrl+b Shift+t  /recipients')).toHaveLength(2);
  });
});
