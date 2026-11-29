/**
 * Tests for the timeouts of a verification (WFE-393): a request runs out when
 * the machine says its time is up, a started SAS that goes nowhere within a
 * minute is cancelled, and neither fires once the session moved on or ended.
 * Fake timers stand in for the clock; the machine is a fake.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { machineFor } from './machineOwner';
import { confirmMatch, requestOwnDevice, sessionOf, startEmoji } from './verification';
import { ACCOUNT, type Desk, deliver, nextChange, startDesk } from './verificationFixtures';
import {
  type FakeRequest,
  OwnUserIdentity,
  fakeRequest,
  out,
  sasIn,
} from '../../test/verificationFakes';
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

/** The id of the one outgoing session. */
const ID = 'acct|F1';

describe('verification timeouts', () => {
  let desk: Desk<ReturnType<typeof fakeMachine>>;
  let request: FakeRequest;

  /** Asks to verify our own devices; the machine gives {@link remainingMs} to the request. */
  async function begin(remainingMs: number): Promise<void> {
    request = fakeRequest({ flowId: 'F1', user: '@me:x', weStarted: true, phase: 0, remainingMs });
    desk.requests.push(request);
    desk.identities.set('@me:x', new OwnUserIdentity([request, out('ask')]));
    await requestOwnDevice(ACCOUNT);
  }

  /** The other side accepts and we start the emoji. */
  async function start(): Promise<void> {
    request.state.phase = 2;
    const ready = nextChange();
    deliver('@me:x', 'm.key.verification.ready');
    await ready;
    await startEmoji(ID);
  }

  beforeEach(() => {
    vi.useFakeTimers();
    desk = startDesk(fakeMachine());
  });

  afterEach(() => {
    desk.stop();
    vi.useRealTimers();
  });

  it('cancels a request when the time the machine gave it runs out', async () => {
    await begin(120_000);

    await vi.advanceTimersByTimeAsync(119_999);

    expect(request.cancel).not.toHaveBeenCalled();

    const cancelled = nextChange();
    await vi.advanceTimersByTimeAsync(1);

    await expect(cancelled).resolves.toMatchObject({
      phase: 'cancelled',
      cancelReason: 'm.timeout',
    });
    expect(request.cancel).toHaveBeenCalledTimes(1);
    expect(desk.host.send).toHaveBeenLastCalledWith(ACCOUNT, [out('cancel')]);
  });

  it('sends only the queue when the machine had nothing to cancel with', async () => {
    await begin(120_000);
    request.cancel.mockImplementation(() => {
      request.state.phase = 5;
      return undefined as never;
    });
    const cancelled = nextChange();

    await vi.advanceTimersByTimeAsync(120_000);

    expect((await cancelled).phase).toBe('cancelled');
    expect(desk.host.send).toHaveBeenLastCalledWith(ACCOUNT, []);
  });

  it('cancels a started SAS that is not answered within a minute', async () => {
    await begin(600_000);
    await start();

    await vi.advanceTimersByTimeAsync(59_999);

    expect(request.cancel).not.toHaveBeenCalled();

    const cancelled = nextChange();
    await vi.advanceTimersByTimeAsync(1);

    await expect(cancelled).resolves.toMatchObject({
      phase: 'cancelled',
      cancelReason: 'm.timeout',
    });
  });

  it('no longer waits for the minute once the emoji are showing', async () => {
    await begin(600_000);
    await start();
    sasIn(request).state.presentable = true;
    const showing = nextChange();
    deliver('@me:x', 'm.key.verification.key');
    await showing;

    await vi.advanceTimersByTimeAsync(60_000);

    expect(request.cancel).not.toHaveBeenCalled();
    expect(sessionOf(ID)?.phase).toBe('showingEmoji');
  });

  it('stops every timer when the session is done', async () => {
    await begin(120_000);
    await start();
    sasIn(request).state.presentable = true;
    const showing = nextChange();
    deliver('@me:x', 'm.key.verification.key');
    await showing;
    await confirmMatch(ID);
    request.state.phase = 4;
    const done = nextChange();
    deliver('@me:x', 'm.key.verification.done');
    await done;

    await vi.advanceTimersByTimeAsync(600_000);

    expect(request.cancel).not.toHaveBeenCalled();
    expect(sessionOf(ID)?.phase).toBe('done');
  });

  it('marks the session cancelled itself when the machine is gone at the deadline', async () => {
    await begin(120_000);
    vi.mocked(machineFor).mockReturnValue(null);
    const cancelled = nextChange();

    await vi.advanceTimersByTimeAsync(120_000);

    await expect(cancelled).resolves.toMatchObject({
      phase: 'cancelled',
      cancelReason: 'm.timeout',
    });
    expect(request.cancel).not.toHaveBeenCalled();
  });

  it('survives a machine that fails at the deadline', async () => {
    await begin(120_000);
    desk.fake.getVerificationRequest.mockImplementation(() => {
      throw new Error('closed');
    });

    await vi.advanceTimersByTimeAsync(120_000);

    expect(desk.fake.getVerificationRequest).toHaveBeenCalledWith(expect.anything(), 'F1');
    expect(sessionOf(ID)?.phase).toBe('requested');
  });
});
