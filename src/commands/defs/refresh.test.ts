/**
 * Tests for /refresh (decision 21): the focused window, `all` the windows
 * shown on the active desktop, and a refusal for any other argument.
 */
import { describe, expect, it, vi } from 'vitest';

import { command } from './refresh';
import { fakeCommandContext } from '../../test/commandContext';
import { appWithLayout } from '../../test/layoutCommand';
import type { CommandContext } from '../types';

/** The command over a desktop of two panes, with its dispatch recorded. */
async function run(args: string) {
  const state = appWithLayout({ type: 'split', dir: 'row', windowId: 'status' });
  const dispatch = vi.fn<CommandContext['dispatch']>();
  const context = fakeCommandContext({ state, windows: state.windows, dispatch });
  const outcome = await command.run(args, context);
  const asked = dispatch.mock.calls.map(([action]) => action);
  return { outcome, asked, activeId: state.windows.activeId };
}

describe('/refresh', () => {
  it('asks the focused window to catch up', async () => {
    const { outcome, asked, activeId } = await run('');

    expect(outcome).toStrictEqual({ ok: true });
    expect(asked).toStrictEqual([{ type: 'catchUp', windowId: activeId }]);
  });

  it('asks every window shown on the desktop, each once, with all', async () => {
    const { asked } = await run(' ALL ');

    expect(asked).toHaveLength(2);
    expect(asked).toContainEqual({ type: 'catchUp', windowId: 'status' });
  });

  it('refuses another argument', async () => {
    const { outcome, asked } = await run('everything');

    expect(outcome).toStrictEqual({ ok: false, message: 'Usage: /refresh [all]' });
    expect(asked).toStrictEqual([]);
  });

  it('describes itself and needs no capability', () => {
    expect(command.usage).toBe('/refresh [all]');
    expect(command.summary).toContain('/refresh all');
    expect(command.requires).toBeUndefined();
  });
});
