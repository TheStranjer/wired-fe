/**
 * Tests for `/whois @user:server` (WFE-379): a Matrix user id opens the Matrix
 * whois window of the active window's account, remembering the room the
 * active window was about; a fedi handle still takes the lookup path and a
 * Matrix id never asks the instance for an account. It needs the `matrix`
 * capability, and somebody signed in.
 */
import { describe, expect, it } from 'vitest';

import { command } from './whois';
import { type AppState, initialAppState } from '../../state/appState';
import { appReducer } from '../../state/reducer';
import { fakeCommandContext } from '../../test/commandContext';
import { MATRIX_PROFILE } from '../../test/matrixSession';
import { membersDesk } from '../../test/roomMembersDesk';
import { ACCOUNT, ROOM_ID, roomDesk, roomSync } from '../../test/roomWindow';
import type { CommandContext } from '../types';

const BOB = '@bob:wired.example';

/** A context over {@link state}. */
function contextOn(state: AppState): CommandContext {
  return fakeCommandContext({ state, windows: state.windows });
}

/** What the window list is asked for when bob's whois opens, with {@link target}. */
function openBob(target: string): unknown {
  return {
    type: 'open',
    ref: { kind: 'profile', accountKey: ACCOUNT.key, target },
    title: BOB,
  };
}

describe('/whois with a Matrix user id', () => {
  it('opens the whois of the user, remembering the focused room window', async () => {
    const context = contextOn(roomDesk(roomSync({})));

    const outcome = await command.run(BOB, context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(context.dispatchWindows).toHaveBeenCalledWith(openBob(`${BOB} ${ROOM_ID}`));
  });

  it('remembers the room of the members window it was run from', async () => {
    const context = contextOn(membersDesk(roomSync({})));

    await command.run(`${BOB} --in float`, context);

    expect(context.dispatch).toHaveBeenCalledWith({
      type: 'openPlaced',
      action: openBob(`${BOB} ${ROOM_ID}`),
      placement: 'float',
    });
  });

  it('remembers no room when the window was about none', async () => {
    const context = contextOn(
      appReducer(roomDesk(), { type: 'windows', action: { type: 'activate', id: 'status' } }),
    );

    const outcome = await command.run(BOB, context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(context.dispatchWindows).toHaveBeenCalledWith(openBob(BOB));
  });

  it('refuses when nobody is signed in', async () => {
    const context = fakeCommandContext({ state: initialAppState() });

    const outcome = await command.run(BOB, context);

    expect(outcome).toStrictEqual({ ok: false, message: 'Not logged in. Type /connect' });
    expect(context.dispatchWindows).not.toHaveBeenCalled();
  });

  it('refuses for an account whose instance has no Matrix, opening nothing', async () => {
    const without = appReducer(roomDesk(roomSync({})), {
      type: 'profile',
      profile: {
        ...MATRIX_PROFILE,
        capabilities: { ...MATRIX_PROFILE.capabilities, matrix: null },
      },
    });
    const context = contextOn(without);

    const outcome = await command.run(BOB, context);

    expect(outcome).toStrictEqual({
      ok: false,
      message: "@lain@wired.example's server (Wired) doesn't offer Matrix",
    });
    expect(context.dispatchWindows).not.toHaveBeenCalled();
  });
});
