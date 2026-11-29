/**
 * Tests for `/away [message]` (WFE-378): it needs the `matrix` capability,
 * describes itself for /help, sets `unavailable` with the trimmed message as
 * the status (or none), and prints what it did.
 */
import { describe, expect, it } from 'vitest';

import { command } from './away';
import { LAIN_KEY, presenceContext } from '../../test/presenceContext';

/** A context for lain with Matrix. */
function context() {
  return presenceContext({ signedIn: true, capability: true, identity: true });
}

describe('/away', () => {
  it('requires the matrix capability and describes itself', () => {
    expect(command.requires).toBe('matrix');
    expect(command.usage).toBe('/away [message]');
    expect(command.summary).toBe('Mark yourself away on Matrix, with an optional message');
  });

  it('sets unavailable with the message as the status message', async () => {
    const ctx = context();

    const outcome = await command.run('  at lunch  ', ctx);

    expect(outcome).toStrictEqual({ ok: true });
    expect(ctx.setMatrixPresence).toHaveBeenCalledWith(LAIN_KEY, {
      presence: 'unavailable',
      statusMsg: 'at lunch',
    });
    expect(ctx.print).toHaveBeenCalledWith('You are away on Matrix: at lunch');
  });

  it('sets unavailable without a status message when none is given', async () => {
    const ctx = context();

    const outcome = await command.run('   ', ctx);

    expect(outcome).toStrictEqual({ ok: true });
    expect(ctx.setMatrixPresence).toHaveBeenCalledWith(LAIN_KEY, { presence: 'unavailable' });
    expect(ctx.print).toHaveBeenCalledWith('You are away on Matrix');
  });
});
