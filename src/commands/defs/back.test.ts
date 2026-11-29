/**
 * Tests for `/back` (WFE-378): it needs the `matrix` capability, describes
 * itself for /help, sets `online` and clears the status message, and prints
 * what it did.
 */
import { describe, expect, it } from 'vitest';

import { command } from './back';
import { LAIN_KEY, presenceContext } from '../../test/presenceContext';

describe('/back', () => {
  it('requires the matrix capability and describes itself', () => {
    expect(command.requires).toBe('matrix');
    expect(command.usage).toBe('/back');
    expect(command.summary).toBe('Mark yourself online on Matrix again');
  });

  it('sets online with an empty status message', async () => {
    const ctx = presenceContext({ signedIn: true, capability: true, identity: true });

    const outcome = await command.run('', ctx);

    expect(outcome).toStrictEqual({ ok: true });
    expect(ctx.setMatrixPresence).toHaveBeenCalledWith(LAIN_KEY, {
      presence: 'online',
      statusMsg: '',
    });
    expect(ctx.print).toHaveBeenCalledWith('You are back online on Matrix');
  });
});
