/**
 * Tests for cancelling a verification and for the calls that find nothing to
 * act on (WFE-393): cancelling through the request or through its SAS, steps
 * the machine has nothing for, and an unknown session, a machine that is gone
 * or forgot the request, and a module without a host. The machine, its requests
 * and the wasm module are fakes.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { machineFor } from './machineOwner';
import {
  type VerificationSession,
  accept,
  cancel,
  confirmMatch,
  onIncoming,
  reportMismatch,
  sessionOf,
  startEmoji,
} from './verification';
import { ACCOUNT, type Desk, deliver, startDesk } from './verificationFixtures';
import { setHost } from './verificationStore';
import { fakeRequest, fakeSas, out } from '../../test/verificationFakes';
import { fakeMachine } from '../../test/verificationMachine';

vi.mock(import('./machineOwner'), () => ({
  startMachine: vi.fn(),
  startedKeys: vi.fn(),
  stopMachine: vi.fn(),
  forgetCryptoStore: vi.fn(),
  machineFor: vi.fn(),
  machineStateFor: vi.fn(),
}));
vi.mock(import('../../crypto/load'), async () => {
  const { CRYPTO } = await import('../../test/verificationMachine');
  return { loadCrypto: vi.fn(async () => await Promise.resolve(CRYPTO as never)) };
});

/** Delivers an incoming request of {@link flowId} from Bob and resolves the session it makes. */
async function incoming(
  desk: Desk<ReturnType<typeof fakeMachine>>,
  flowId: string,
  phase = 1,
): Promise<{
  readonly session: VerificationSession;
  readonly request: ReturnType<typeof fakeRequest>;
}> {
  const request = fakeRequest({ flowId, user: '@bob:x', weStarted: false, phase });
  desk.requests.push(request);
  const heard = new Promise<VerificationSession>((resolve) => {
    const off = onIncoming(ACCOUNT, (session) => {
      off();
      resolve(session);
    });
  });
  deliver('@bob:x', 'm.key.verification.request');
  return { session: await heard, request };
}

describe('verification cancel', () => {
  let desk: Desk<ReturnType<typeof fakeMachine>>;

  beforeEach(() => {
    desk = startDesk(fakeMachine());
  });

  afterEach(() => {
    desk.stop();
  });

  it('cancels a request that has no emoji yet', async () => {
    const { session, request } = await incoming(desk, 'F4');

    const cancelled = await cancel(session.id);

    expect(request.cancel).toHaveBeenCalledTimes(1);
    expect(cancelled).toMatchObject({ phase: 'cancelled', cancelReason: 'm.user' });
    expect(desk.host.send).toHaveBeenLastCalledWith(ACCOUNT, [out('cancel')]);
  });

  it('cancels through the SAS once there is one', async () => {
    const sas = fakeSas(false);
    const { session, request } = await incoming(desk, 'F5');
    request.state.phase = 3;
    request.state.sas = sas;

    await cancel(session.id);

    expect(sas.cancel).toHaveBeenCalledTimes(1);
    expect(request.cancel).not.toHaveBeenCalled();
    expect(sessionOf(session.id)?.phase).toBe('cancelled');
  });

  it('cancels through the request when its SAS was already cancelled', async () => {
    const { session, request } = await incoming(desk, 'F6');
    const sas = fakeSas(false);
    sas.cancel.mockReturnValue(undefined as never);
    request.state.sas = sas;

    await cancel(session.id);

    expect(request.cancel).toHaveBeenCalledTimes(1);
  });

  it('asks the machine for nothing it cannot give: no emoji start, no SAS to confirm or reject', async () => {
    const { session, request } = await incoming(desk, 'F7');
    request.startSas.mockResolvedValueOnce(undefined as never);

    await startEmoji(session.id);
    await confirmMatch(session.id);
    const after = await reportMismatch(session.id);

    expect(desk.host.send).toHaveBeenCalledTimes(3);
    expect(desk.host.send).toHaveBeenLastCalledWith(ACCOUNT, []);
    expect(after?.phase).toBe('requested');
  });

  it('answers null for a session it does not know', async () => {
    await expect(accept('acct|nope')).resolves.toBeNull();
    await expect(cancel('acct|nope')).resolves.toBeNull();
  });

  it('answers null when the machine is gone, and keeps the session as it was', async () => {
    const { session } = await incoming(desk, 'F8');
    vi.mocked(machineFor).mockReturnValue(null);

    await expect(accept(session.id)).resolves.toBeNull();
    expect(sessionOf(session.id)?.phase).toBe('requested');
  });

  it('answers null when the machine forgot the request', async () => {
    const { session } = await incoming(desk, 'F9');
    desk.requests.length = 0;

    await expect(accept(session.id)).resolves.toBeNull();
  });

  it('keeps the session as it was when the machine forgets the request during the action', async () => {
    const { session, request } = await incoming(desk, 'F11');
    request.accept.mockImplementationOnce(() => {
      desk.requests.length = 0;
      return out('accept');
    });

    const after = await accept(session.id);

    expect(after?.phase).toBe('requested');
    expect(desk.host.send).toHaveBeenLastCalledWith(ACCOUNT, [out('accept')]);
  });

  it('still acts when the module has no host to send through', async () => {
    const { session } = await incoming(desk, 'F10');
    setHost(null);

    const after = await accept(session.id);

    expect(after?.phase).toBe('ready');
    expect(desk.host.send).not.toHaveBeenCalled();
  });
});
