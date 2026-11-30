/**
 * Tests for `/devices` (WFE-402): it opens the sessions window of the active
 * account, placed as `--in` says, and is refused with nobody signed in.
 */
import { describe, expect, it } from 'vitest';

import { command } from './devices';
import { devicesWindowOpen } from '../../state/devicesWindow';
import { fakeCommandContext } from '../../test/commandContext';
import { contextOn } from '../../test/roomCommand';
import { ACCOUNT, roomDesk } from '../../test/roomWindow';

describe('/devices', () => {
  it('requires the matrix capability', () => {
    expect(command.requires).toBe('matrix');
  });

  it('opens the devices window of the active account in the focused pane', async () => {
    const { context } = contextOn(roomDesk());

    const outcome = await command.run('', context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(context.dispatchWindows).toHaveBeenCalledExactlyOnceWith(devicesWindowOpen(ACCOUNT.key));
  });

  it('places the window as --in says', async () => {
    const { context } = contextOn(roomDesk());

    await command.run('--in float', context);

    expect(context.dispatch).toHaveBeenCalledExactlyOnceWith({
      type: 'openPlaced',
      action: devicesWindowOpen(ACCOUNT.key),
      placement: 'float',
    });
  });

  it('is refused with nobody signed in', async () => {
    await expect(command.run('', fakeCommandContext())).resolves.toStrictEqual({
      ok: false,
      message: 'Not logged in. Type /connect',
    });
  });

  it('has a usage and a summary', () => {
    expect(command.usage).toBe('/devices');
    expect(command.summary).toContain('sessions');
  });
});
