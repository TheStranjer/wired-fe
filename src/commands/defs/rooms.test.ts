/**
 * Tests for `/rooms` (WFE-372): it opens the rooms list of the active account
 * in a split to the right, or where `--in` says, and is refused with nobody
 * signed in.
 */
import { describe, expect, it } from 'vitest';

import { command } from './rooms';
import { openRoomsList } from '../../state/roomsWindow';
import { fakeCommandContext } from '../../test/commandContext';
import { contextOn } from '../../test/roomCommand';
import { ACCOUNT, roomDesk } from '../../test/roomWindow';

describe('/rooms', () => {
  it('requires the matrix capability', () => {
    expect(command.requires).toBe('matrix');
  });

  it('opens the rooms list of the active account in a split to the right', async () => {
    const { context } = contextOn(roomDesk());

    const outcome = await command.run('', context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(context.dispatch).toHaveBeenCalledExactlyOnceWith(openRoomsList(ACCOUNT.key));
  });

  it('places the list as --in says', async () => {
    const { context } = contextOn(roomDesk());

    await command.run('--in float', context);

    expect(context.dispatch).toHaveBeenCalledExactlyOnceWith(openRoomsList(ACCOUNT.key, 'float'));
  });

  it('is refused with nobody signed in', async () => {
    await expect(command.run('', fakeCommandContext())).resolves.toStrictEqual({
      ok: false,
      message: 'Not logged in. Type /connect',
    });
  });
});
