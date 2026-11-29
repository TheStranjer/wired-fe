/**
 * Tests for `/members` (WFE-379): in a Matrix room window, or in the members
 * window of one, it opens the room's members window beside it (the kind's own
 * placement, `--in` over it); anywhere else it refuses and opens nothing. The
 * definition needs the `matrix` capability.
 */
import { describe, expect, it } from 'vitest';

import { command } from './members';
import { type AppState, initialAppState } from '../../state/appState';
import { fakeCommandContext } from '../../test/commandContext';
import { membersDesk } from '../../test/roomMembersDesk';
import { ACCOUNT, ROOM_ID, roomDesk, roomSync, stateEvent } from '../../test/roomWindow';
import type { CommandContext } from '../types';

const OPEN = {
  type: 'open',
  ref: { kind: 'roomMembers', accountKey: ACCOUNT.key, target: ROOM_ID },
  title: 'members:the wired',
} as const;

/** A context over {@link state}, whose active window is the one its desk opened last. */
function contextOn(state: AppState): CommandContext {
  return fakeCommandContext({ state, windows: state.windows });
}

const NAMED = roomSync({ state: [stateEvent('$n', 'm.room.name', { name: 'the wired' })] });

describe('/members', () => {
  it('describes itself and needs the matrix capability', () => {
    expect(command.requires).toBe('matrix');
    expect(command.usage).toBe('/members');
    expect(command.summary).toBe('List the members of the room in the focused window');
  });

  it('opens the members window of the room in the focused room window, beside it', async () => {
    const context = contextOn(roomDesk(NAMED));

    const outcome = await command.run('', context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(context.dispatch).toHaveBeenCalledWith({
      type: 'openPlaced',
      action: OPEN,
      placement: 'vsplit',
    });
  });

  it('works from the members window too, and places the window as --in says', async () => {
    const context = contextOn(membersDesk(NAMED));

    const outcome = await command.run('--in float', context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(context.dispatch).toHaveBeenCalledWith({
      type: 'openPlaced',
      action: OPEN,
      placement: 'float',
    });
  });

  it('refuses in a window that is no room, opening nothing', async () => {
    const context = fakeCommandContext({ state: initialAppState() });

    const outcome = await command.run('', context);

    expect(outcome).toStrictEqual({
      ok: false,
      message:
        'Open a Matrix room first: /members lists the members of the room in the focused window',
    });
    expect(context.dispatch).not.toHaveBeenCalled();
    expect(context.dispatchWindows).not.toHaveBeenCalled();
  });

  it('refuses a bad --in', async () => {
    const context = contextOn(roomDesk(NAMED));

    const outcome = await command.run('--in sideways', context);

    expect(outcome.ok).toBe(false);
    expect(context.dispatch).not.toHaveBeenCalled();
  });
});
