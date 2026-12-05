/**
 * Tests for /jump new (decision 21): it jumps the focused window when posts
 * arrived below the reader, only says so when none did, and refuses any other
 * argument.
 */
import { describe, expect, it, vi } from 'vitest';

import { command } from './jump';
import type { AppState } from '../../state/appState';
import { fakeCommandContext } from '../../test/commandContext';
import { HOME_ID, SCROLLED_UP, after, arriving, freshDesk } from '../../test/freshDesk';
import type { CommandContext } from '../types';

/** The command over {@link state}, with what it dispatched and printed. */
async function run(args: string, state: AppState = freshDesk()) {
  const dispatch = vi.fn<CommandContext['dispatch']>();
  const print = vi.fn<CommandContext['print']>();
  const context = fakeCommandContext({ state, windows: state.windows, dispatch, print });
  const outcome = await command.run(args, context);
  return { outcome, dispatch, print };
}

describe('/jump new', () => {
  it('jumps the focused window to its first new post', async () => {
    const away = after(freshDesk(), SCROLLED_UP, arriving('a'));

    const { outcome, dispatch, print } = await run(' NEW ', away);

    expect(outcome).toStrictEqual({ ok: true });
    expect(dispatch).toHaveBeenCalledExactlyOnceWith({ type: 'jumpNew', windowId: HOME_ID });
    expect(print).not.toHaveBeenCalled();
  });

  it('only says so when nothing is new', async () => {
    const { outcome, dispatch, print } = await run('new');

    expect(outcome).toStrictEqual({ ok: true });
    expect(dispatch).not.toHaveBeenCalled();
    expect(print).toHaveBeenCalledExactlyOnceWith('Nothing new to jump to');
  });

  it('refuses another argument', async () => {
    const { outcome, dispatch } = await run('');

    expect(outcome).toStrictEqual({ ok: false, message: 'Usage: /jump new' });
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('describes itself and needs no capability', () => {
    expect(command.usage).toBe('/jump new');
    expect(command.summary).toBe('Scroll the focused window to its first new post');
    expect(command.requires).toBeUndefined();
  });
});
