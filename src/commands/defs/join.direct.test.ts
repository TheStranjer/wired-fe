/**
 * Tests for `/join` on a pending invite (WFE-421): a direct one records the
 * room in `m.direct` under the inviter, any other writes nothing, and a failed
 * write prints to the status window while the room still opens.
 */
import { describe, expect, it, vi } from 'vitest';

import { command } from './join';
import { printAction } from '../../state/appState';
import { roomAwaited } from '../../state/matrixPending';
import { appReducer } from '../../state/reducer';
import { roomWindowOpen } from '../../state/roomsWindow';
import { fakeCommandContext } from '../../test/commandContext';
import { INVITED_ROOM, serveDirectInvite } from '../../test/matrixDirectInvite';
import { DIRECT_PATH } from '../../test/matrixQuery';
import { syncedRooms } from '../../test/matrixRooms';
import { ACCOUNT, roomDesk, roomSync } from '../../test/roomWindow';
import { STATUS_WINDOW_ID } from '../../windows/model';
import type { CommandContext } from '../types';

const EVE = '@eve:wired.example';

/** A context for lain with a pending invite from eve, direct or not. */
function invited(isDirect: boolean): CommandContext {
  const invite = { [INVITED_ROOM]: { name: 'secret', inviter: EVE, isDirect } };
  const state = appReducer(roomDesk(roomSync({})), syncedRooms(ACCOUNT.key, { invite }));
  return fakeCommandContext({ state, windows: state.windows });
}

describe('/join on a pending invite', () => {
  it('records a direct one in m.direct under the inviter', async () => {
    const sent = serveDirectInvite();
    const context = invited(true);

    await expect(command.run(INVITED_ROOM, context)).resolves.toStrictEqual({ ok: true });

    expect(sent.at(-1)).toStrictEqual({
      method: 'PUT',
      path: DIRECT_PATH,
      body: { [EVE]: [INVITED_ROOM] },
    });
    expect(context.dispatch).toHaveBeenCalledExactlyOnceWith(
      roomAwaited(ACCOUNT.key, INVITED_ROOM),
    );
  });

  it('writes nothing when the room is already listed', async () => {
    const sent = serveDirectInvite({ read: { status: 200, body: { [EVE]: [INVITED_ROOM] } } });

    await command.run(INVITED_ROOM, invited(true));

    expect(sent.map((call) => call.method)).toStrictEqual(['POST', 'GET']);
  });

  it('writes nothing for one that is not direct', async () => {
    const sent = serveDirectInvite();

    await command.run(INVITED_ROOM, invited(false));

    expect(sent.map((call) => call.method)).toStrictEqual(['POST']);
  });

  it('writes nothing for an account sync has not told about', async () => {
    const sent = serveDirectInvite();
    const state = roomDesk();

    await command.run(INVITED_ROOM, fakeCommandContext({ state, windows: state.windows }));

    expect(sent.map((call) => call.method)).toStrictEqual(['POST']);
  });

  it('prints a failed write to the status window and still opens the room', async () => {
    serveDirectInvite({ save: { status: 500, body: { errcode: 'M_UNKNOWN', error: 'Boom' } } });
    const context = invited(true);
    // Only the clock stands still, so the printed line's stamp can be compared.
    vi.useFakeTimers({ toFake: ['Date'] });

    await expect(command.run(INVITED_ROOM, context)).resolves.toStrictEqual({ ok: true });

    expect(context.dispatch).toHaveBeenCalledTimes(2);
    expect(context.dispatch).toHaveBeenNthCalledWith(1, roomAwaited(ACCOUNT.key, INVITED_ROOM));
    expect(context.dispatch).toHaveBeenLastCalledWith(
      printAction(
        STATUS_WINDOW_ID,
        'error',
        'Joined secret, but could not record it as a direct chat: Matrix error M_UNKNOWN: Boom',
      ),
    );
    expect(context.dispatchWindows).toHaveBeenCalledExactlyOnceWith(
      roomWindowOpen(ACCOUNT.key, INVITED_ROOM, INVITED_ROOM),
    );

    vi.useRealTimers();
  });
});
