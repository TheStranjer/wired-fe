/**
 * Tests for /actors: it opens every group about the labelled or selected post,
 * closes them when all are open, and refuses a post with no group, IRC lines
 * and a missing target.
 */
import { describe, expect, it, vi } from 'vitest';

import { command } from './actors';
import { type AppAction, appReducer } from '../../state/reducer';
import { bufferFor } from '../../state/selectors';
import { fakeCommandContext } from '../../test/commandContext';
import { status } from '../../test/fixtures';
import { from } from '../../test/groupNotes';
import { homeContext } from '../../test/homeWindow';
import { activeWindow } from '../../windows/model';
import type { CommandContext } from '../types';

/** Two favourites and two boosts of the post `q`, which the window labels a1. */
const NOTES = [from('a'), from('b'), from('c', 'reblog'), from('d', 'reblog')];

/** The context after `actions` happen to its active window. */
function after(context: CommandContext, actions: readonly AppAction[]): CommandContext {
  const state = actions.reduce(appReducer, context.state);
  return fakeCommandContext({ state, windows: state.windows });
}

/** The active window holding {@link NOTES} and a post `lone` (a0) with no group. */
function grouped(): CommandContext {
  const context = homeContext([status('lone')]);
  const { id } = activeWindow(context.windows);
  return after(context, [
    { type: 'notifications', windowId: id, notifications: NOTES, where: 'newer' },
  ]);
}

/** Apply what the command dispatched, and read which groups stand open. */
async function run(args: string, context: CommandContext): Promise<CommandContext> {
  await expect(command.run(args, context)).resolves.toStrictEqual({ ok: true });

  return after(
    context,
    vi.mocked(context.dispatch).mock.calls.map(([action]) => action),
  );
}

/** How many groups the active window holds open. */
function openCount(context: CommandContext): number {
  return bufferFor(context.state, activeWindow(context.windows).id).revealed.size;
}

describe('/actors', () => {
  it('opens every group of the labelled post, then closes them', async () => {
    const opened = await run('a1', grouped());

    expect(openCount(opened)).toBe(2);

    expect(openCount(await run('a1', opened))).toBe(0);
  });

  it('opens only the closed groups when some are already open', async () => {
    const opened = await run('a1', grouped());
    const { id } = activeWindow(opened.windows);
    const [key = ''] = bufferFor(opened.state, id).revealed;
    const half = after(opened, [{ type: 'toggleReveal', windowId: id, key }]);

    expect(openCount(await run('a1', half))).toBe(2);
  });

  it.each([
    ['a post with no group', 'a0', 'No grouped notifications about [a0] here'],
    ['a label no line has', 'z9', 'No post z9 here'],
  ])('refuses %s', async (_name, args, message) => {
    const context = grouped();

    await expect(command.run(args, context)).resolves.toStrictEqual({ ok: false, message });
    expect(context.dispatch).not.toHaveBeenCalled();
  });

  it('refuses a window drawn as IRC lines, which never group', async () => {
    const context = grouped();
    const { id } = activeWindow(context.windows);
    const lines = after(context, [
      { type: 'windows', action: { type: 'setDisplay', id, overrides: { density: 'lines' } } },
    ]);

    await expect(command.run('a1', lines)).resolves.toMatchObject({ ok: false });
    expect(lines.dispatch).not.toHaveBeenCalled();
  });

  it('is bound to x in navigation mode', () => {
    expect(command.bindings).toStrictEqual([{ mode: 'navigation', chord: 'x', args: '' }]);
    expect(command.summary).toBe('Show or hide everyone in a grouped notification');
  });
});
