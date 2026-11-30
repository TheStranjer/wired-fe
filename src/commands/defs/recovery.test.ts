/**
 * Tests for `/recovery` (WFE-392): it opens the recovery window of the active
 * account as a float, or where `--in` says, shows an account's status instead of
 * setting anything up by itself, and is refused with nobody signed in.
 */
import { describe, expect, it } from 'vitest';

import { command } from './recovery';
import { recoveryWindowOpen } from '../../state/recoveryWindow';
import { fakeCommandContext } from '../../test/commandContext';
import { contextOn } from '../../test/roomCommand';
import { ACCOUNT, roomDesk } from '../../test/roomWindow';

describe('/recovery', () => {
  it('requires the matrix capability', () => {
    expect(command.requires).toBe('matrix');
  });

  it('opens the recovery window of the active account as a float', async () => {
    const { context } = contextOn(roomDesk());

    const outcome = await command.run('', context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(context.dispatch).toHaveBeenCalledExactlyOnceWith({
      type: 'openPlaced',
      action: recoveryWindowOpen(ACCOUNT.key),
      placement: 'float',
    });
  });

  it('places the window as --in says', async () => {
    const { context } = contextOn(roomDesk());

    await command.run('--in vsplit', context);

    expect(context.dispatch).toHaveBeenCalledExactlyOnceWith({
      type: 'openPlaced',
      action: recoveryWindowOpen(ACCOUNT.key),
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
    expect(command.usage).toBe('/recovery [--in <placement>]');
    expect(command.summary).toContain('recovery');
  });
});
