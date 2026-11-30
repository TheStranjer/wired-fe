/**
 * Tests for `/verifysession` (WFE-396): it opens the verify-this-device window
 * of the active account as a float, or where `--in` says, and is refused with
 * nobody signed in.
 */
import { describe, expect, it } from 'vitest';

import { command } from './verifysession';
import { verifyDeviceWindowOpen } from '../../state/verifyDeviceWindow';
import { fakeCommandContext } from '../../test/commandContext';
import { contextOn } from '../../test/roomCommand';
import { ACCOUNT, roomDesk } from '../../test/roomWindow';

describe('/verifysession', () => {
  it('requires the matrix capability', () => {
    expect(command.requires).toBe('matrix');
  });

  it('opens the window of the active account as a float', async () => {
    const { context } = contextOn(roomDesk());

    const outcome = await command.run('', context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(context.dispatch).toHaveBeenCalledExactlyOnceWith({
      type: 'openPlaced',
      action: verifyDeviceWindowOpen(ACCOUNT.key),
      placement: 'float',
    });
  });

  it('places the window as --in says', async () => {
    const { context } = contextOn(roomDesk());

    await command.run('--in vsplit', context);

    expect(context.dispatch).toHaveBeenCalledExactlyOnceWith({
      type: 'openPlaced',
      action: verifyDeviceWindowOpen(ACCOUNT.key),
      placement: 'vsplit',
    });
  });

  it('is refused with nobody signed in', async () => {
    await expect(command.run('', fakeCommandContext())).resolves.toStrictEqual({
      ok: false,
      message: 'Not logged in. Type /connect',
    });
  });

  it('describes itself', () => {
    expect(command.usage).toBe('/verifysession [--in <placement>]');
    expect(command.summary).toContain('Verify this device');
  });
});
