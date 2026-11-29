/**
 * Tests for the crypto step of the sync loop: an open machine gets the
 * response and the hooks are keyed by the account; a machine that is not open
 * (never started, still opening, locked elsewhere, failed to open) is skipped.
 */
import * as v from 'valibot';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { machineFor, machineStateFor } from './machineOwner';
import { receiveChanges } from './syncChanges';
import { cryptoStep } from './syncStep';
import { feedRoomVerification } from './verificationRoom';
import { SyncResponseSchema } from '../../api/schemas/matrix/sync';
import type { OlmMachine } from '../../crypto/machine';

vi.mock(import('./machineOwner'), () => ({
  startMachine: vi.fn(),
  startedKeys: vi.fn(),
  stopMachine: vi.fn(),
  forgetCryptoStore: vi.fn(),
  machineFor: vi.fn(),
  machineStateFor: vi.fn(),
}));
vi.mock(import('./syncChanges'), () => ({ receiveChanges: vi.fn() }));
vi.mock(import('./verificationRoom'), () => ({ feedRoomVerification: vi.fn() }));

const MACHINE = { close: vi.fn() } as unknown as OlmMachine;
const RESPONSE = v.parse(SyncResponseSchema, { next_batch: 's1' });

describe(cryptoStep, () => {
  const hooks = {
    report: vi.fn(),
    trigger: vi.fn(async () => {
      await Promise.resolve();
    }),
  };

  beforeEach(() => {
    vi.mocked(machineFor).mockReset().mockResolvedValue(MACHINE);
    vi.mocked(machineStateFor).mockReset().mockReturnValue('open');
    vi.mocked(receiveChanges).mockReset().mockResolvedValue(undefined);
    vi.mocked(feedRoomVerification).mockReset().mockResolvedValue(false);
    hooks.report.mockClear();
    hooks.trigger.mockClear();
  });

  it('gives an open machine the response', async () => {
    await cryptoStep(hooks)('acct', RESPONSE);

    expect(receiveChanges).toHaveBeenCalledExactlyOnceWith(
      MACHINE,
      { accountKey: 'acct', response: RESPONSE },
      expect.any(Object),
    );
    expect(machineFor).toHaveBeenCalledWith('acct');
  });

  it('tells the hooks which account a failure or a trigger belongs to', async () => {
    await cryptoStep(hooks)('acct', RESPONSE);
    const given = vi.mocked(receiveChanges).mock.calls[0]?.[2];

    given?.report({ kind: 'machine', message: 'x' });
    await given?.trigger();

    expect(hooks.report).toHaveBeenCalledExactlyOnceWith('acct', { kind: 'machine', message: 'x' });
    expect(hooks.trigger).toHaveBeenCalledExactlyOnceWith('acct');
  });

  it('gives the machine the room verification events after the sync changes, and sends nothing for none', async () => {
    await cryptoStep(hooks)('acct', RESPONSE);

    expect(feedRoomVerification).toHaveBeenCalledExactlyOnceWith(MACHINE, 'acct', RESPONSE);
    expect(vi.mocked(receiveChanges).mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(feedRoomVerification).mock.invocationCallOrder[0] ?? 0,
    );
    expect(hooks.trigger).not.toHaveBeenCalled();
  });

  it('sends what the machine queued for the room verification events it took', async () => {
    vi.mocked(feedRoomVerification).mockResolvedValue(true);

    await cryptoStep(hooks)('acct', RESPONSE);

    expect(hooks.trigger).toHaveBeenCalledExactlyOnceWith('acct');
  });

  it.each([null, 'opening', 'lockedElsewhere', 'failed'] as const)(
    'skips an account whose machine is %s',
    async (state) => {
      vi.mocked(machineStateFor).mockReturnValue(state);

      await cryptoStep(hooks)('acct', RESPONSE);

      expect(machineFor).not.toHaveBeenCalled();
      expect(receiveChanges).not.toHaveBeenCalled();
    },
  );

  it('skips a machine whose promise rejects', async () => {
    vi.mocked(machineFor).mockRejectedValue(new Error('stopped'));

    await cryptoStep(hooks)('acct', RESPONSE);

    expect(receiveChanges).not.toHaveBeenCalled();
  });

  it('skips an account that has no machine at all', async () => {
    vi.mocked(machineFor).mockReturnValue(null);

    await cryptoStep(hooks)('acct', RESPONSE);

    expect(receiveChanges).not.toHaveBeenCalled();
  });
});
