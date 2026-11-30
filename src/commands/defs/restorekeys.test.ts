/**
 * Tests for `/restorekeys` (WFE-398): it asks the app to restore the room keys
 * of the active account, answers the reason when that cannot start, and is
 * refused with nobody signed in.
 */
import { describe, expect, it, vi } from 'vitest';

import { command } from './restorekeys';
import { fakeCommandContext } from '../../test/commandContext';
import { contextOn } from '../../test/roomCommand';
import { ACCOUNT, roomDesk } from '../../test/roomWindow';

describe('/restorekeys', () => {
  it('requires the matrix capability', () => {
    expect(command.requires).toBe('matrix');
  });

  it('restores the keys of the active account', async () => {
    const { context } = contextOn(roomDesk());

    const outcome = await command.run('', context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(context.verify.restoreKeys).toHaveBeenCalledExactlyOnceWith(ACCOUNT.key);
  });

  it('answers why the restore could not start', async () => {
    const { context } = contextOn(roomDesk());
    vi.mocked(context.verify.restoreKeys).mockResolvedValue('Key backup is not enabled');

    await expect(command.run('', context)).resolves.toStrictEqual({
      ok: false,
      message: 'Key backup is not enabled',
    });
  });

  it('is refused with nobody signed in', async () => {
    await expect(command.run('', fakeCommandContext())).resolves.toStrictEqual({
      ok: false,
      message: 'Not logged in. Type /connect',
    });
  });

  it('describes itself', () => {
    expect(command.usage).toBe('/restorekeys');
    expect(command.summary).toContain('backed-up room keys');
  });
});
