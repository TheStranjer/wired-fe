/**
 * Tests for the trigger of the machine's outgoing requests (WFE-369): nothing
 * happens without an open machine or a Matrix session, the run goes to the
 * account's homeserver with its token, and a failure says so in the status
 * window. The owner of the machines and the run itself are faked.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { machineFor } from './machineOwner';
import { processOutgoing, sendRequests } from './outgoing';
import { triggerOutgoing } from './outgoingTrigger';
import type { OlmMachine, OutgoingRequest } from '../../crypto/machine';
import { matrixSetup } from '../../test/matrixSession';
import { ORIGIN, statusLines } from '../../test/refreshHarness';

vi.mock(import('./machineOwner'), () => ({
  startMachine: vi.fn(),
  startedKeys: vi.fn(),
  stopMachine: vi.fn(),
  forgetCryptoStore: vi.fn(),
  machineFor: vi.fn(),
  machineStateFor: vi.fn(),
}));
vi.mock(import('./outgoing'), () => ({ processOutgoing: vi.fn(), sendRequests: vi.fn() }));

const MACHINE = { close: vi.fn() } as unknown as OlmMachine;

/** The failure sink the trigger gave {@link processOutgoing}. */
function sink(): Parameters<typeof processOutgoing>[2] {
  const call = vi.mocked(processOutgoing).mock.calls[0];
  if (call === undefined) {
    throw new Error('no run');
  }
  return call[2];
}

describe(triggerOutgoing, () => {
  beforeEach(() => {
    vi.mocked(machineFor).mockReset();
    vi.mocked(processOutgoing).mockReset();
    vi.mocked(machineFor).mockResolvedValue(MACHINE);
  });

  it('does nothing for an account without a machine', async () => {
    const { deps, key } = matrixSetup();
    vi.mocked(machineFor).mockReturnValue(null);

    await triggerOutgoing(deps, key);

    expect(processOutgoing).not.toHaveBeenCalled();
  });

  it('does nothing when the machine never opened', async () => {
    const { deps, key } = matrixSetup();
    vi.mocked(machineFor).mockRejectedValue(new Error('locked'));

    await triggerOutgoing(deps, key);

    expect(processOutgoing).not.toHaveBeenCalled();
  });

  it('does nothing when the account is gone', async () => {
    const { deps, key } = matrixSetup();

    await triggerOutgoing(
      { ...deps, refresher: null, getState: () => ({ ...deps.getState(), accounts: [] }) },
      key,
    );

    expect(processOutgoing).not.toHaveBeenCalled();
  });

  it('does nothing when the instance has lost Matrix', async () => {
    const { deps, key } = matrixSetup(false);

    await triggerOutgoing(deps, key);

    expect(processOutgoing).not.toHaveBeenCalled();
  });

  it('runs the machine against the homeserver with the account token', async () => {
    const { deps, key } = matrixSetup();

    await triggerOutgoing(deps, key);

    expect(processOutgoing).toHaveBeenCalledExactlyOnceWith(
      MACHINE,
      { baseUrl: ORIGIN, token: 'token-1' },
      expect.any(Function),
    );
  });

  it('sends the requests a machine call handed back before the queue', async () => {
    const { deps, key } = matrixSetup();
    const order: string[] = [];
    vi.mocked(sendRequests)
      .mockReset()
      .mockImplementation(async () => {
        order.push('direct');
        await Promise.resolve();
      });
    vi.mocked(processOutgoing).mockImplementation(async () => {
      order.push('queue');
      await Promise.resolve();
    });
    const direct = [{ id: 'r1', type: 3 }] as unknown as OutgoingRequest[];

    await triggerOutgoing(deps, key, direct);

    expect(sendRequests).toHaveBeenCalledExactlyOnceWith(
      { machine: MACHINE, session: { baseUrl: ORIGIN, token: 'token-1' } },
      direct,
      expect.any(Function),
    );
    expect(order).toStrictEqual(['direct', 'queue']);
  });

  it('hands none to send directly when none were handed back', async () => {
    const { deps, key } = matrixSetup();
    vi.mocked(sendRequests).mockReset();

    await triggerOutgoing(deps, key);

    expect(sendRequests).toHaveBeenCalledExactlyOnceWith(
      { machine: MACHINE, session: { baseUrl: ORIGIN, token: 'token-1' } },
      [],
      expect.any(Function),
    );
  });

  it('says in the status window that an API call failed', async () => {
    const { deps, key, actions } = matrixSetup();
    await triggerOutgoing(deps, key);

    sink()({ kind: 'network', message: 'down' });

    expect(statusLines(actions)).toStrictEqual([
      'Encryption requests of @lain@wired.example could not be sent: Network error: down',
    ]);
  });

  it('says in the status window that the machine failed', async () => {
    const { deps, key, actions } = matrixSetup();
    await triggerOutgoing(deps, key);

    sink()({ kind: 'machine', message: 'Error: closed' });

    expect(statusLines(actions)).toStrictEqual([
      'Encryption requests of @lain@wired.example could not be sent: Error: closed',
    ]);
  });
});
