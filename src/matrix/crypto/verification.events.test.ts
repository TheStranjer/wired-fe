/**
 * Tests for how the to-device events reach the verification module (WFE-393):
 * only verification events from a machine that is open make it read the
 * machine again; a request that is over, our own or already followed is not
 * announced as a new one; one that breaks does not stop the next; listeners
 * can leave and can fail without hurting the others; stopping forgets all.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { machineFor } from './machineOwner';
import { publishToDeviceEvents } from './toDeviceEvents';
import { onIncoming, onSessionChange, sessionOf } from './verification';
import { ACCOUNT, type Desk, deliver, nextChange, startDesk } from './verificationFixtures';
import { settle } from '../../test/verificationDesk';
import { fakeRequest } from '../../test/verificationFakes';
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

describe('verification events', () => {
  let desk: Desk<ReturnType<typeof fakeMachine>>;

  beforeEach(() => {
    desk = startDesk(fakeMachine());
  });

  afterEach(() => {
    desk.stop();
  });

  it('follows an incoming request that nobody is listening for', async () => {
    desk.requests.push(fakeRequest({ flowId: 'A', user: '@bob:x', weStarted: false }));
    const next = nextChange();

    deliver('@bob:x');

    expect((await next).id).toBe('acct|A');
    expect(sessionOf('acct|A')?.phase).toBe('requested');
  });

  it('reads the machine for the senders of verification events, each once', async () => {
    desk.requests.push(fakeRequest({ flowId: 'A', user: '@bob:x', weStarted: false }));
    desk.requests.push(fakeRequest({ flowId: 'B', user: '@eve:x', weStarted: false }));
    const heard: string[] = [];
    const off = onSessionChange((session) => {
      heard.push(session.id);
    });
    const incoming = vi.fn();
    const stopIncoming = onIncoming(ACCOUNT, incoming);
    const events = ['@bob:x', '@eve:x', '@bob:x'].map((sender) => ({
      rawEvent: JSON.stringify({ type: 'm.key.verification.request', sender, content: {} }),
    }));

    publishToDeviceEvents(ACCOUNT, events as never);
    await settle();

    expect([...heard].sort()).toStrictEqual(['acct|A', 'acct|B']);
    expect(desk.fake.getVerificationRequests).toHaveBeenCalledTimes(2);
    expect(incoming).toHaveBeenCalledTimes(2);

    off();
    stopIncoming();
  });

  it('ignores events that are not verification events, or cannot be read', () => {
    const plain = {
      rawEvent: JSON.stringify({ type: 'm.room_key', sender: '@bob:x', content: {} }),
    };
    const broken = { rawEvent: 'not json' };
    const undecryptable = { wireEvent: '{}' };

    publishToDeviceEvents(ACCOUNT, [plain, broken, undecryptable] as never);

    expect(machineFor).not.toHaveBeenCalled();
    expect(desk.fake.getVerificationRequests).not.toHaveBeenCalled();
  });

  it('does nothing while the machine is not open', async () => {
    vi.mocked(machineFor).mockReturnValue(null);

    deliver('@bob:x');
    await settle();

    expect(machineFor).toHaveBeenCalledTimes(1);
    expect(desk.fake.getVerificationRequests).not.toHaveBeenCalled();
  });

  it('does nothing when the machine never opened', async () => {
    vi.mocked(machineFor).mockRejectedValue(new Error('locked'));

    deliver('@bob:x');
    await settle();

    expect(machineFor).toHaveBeenCalledTimes(1);
    expect(desk.fake.getVerificationRequests).not.toHaveBeenCalled();
  });

  it('goes on with the next event after one the machine could not read', async () => {
    desk.fake.getVerificationRequests.mockImplementationOnce(() => {
      throw new Error('closed');
    });
    deliver('@bob:x');
    await settle();
    desk.requests.push(fakeRequest({ flowId: 'A', user: '@bob:x', weStarted: false }));
    const next = nextChange();

    deliver('@bob:x');

    expect((await next).id).toBe('acct|A');
  });

  it.each([
    ['finished', { phase: 4 }],
    ['cancelled', { phase: 5 }],
    ['started by us', { weStarted: true }],
  ])('does not announce a request that is %s', async (_name, change) => {
    desk.requests.push(fakeRequest({ flowId: 'A', user: '@bob:x', weStarted: false, ...change }));
    const heard = vi.fn();
    const off = onIncoming(ACCOUNT, heard);

    deliver('@bob:x');
    await settle();

    expect(desk.fake.getVerificationRequests).toHaveBeenCalledTimes(1);
    expect(heard).not.toHaveBeenCalled();
    expect(sessionOf('acct|A')).toBeUndefined();

    off();
  });

  it('announces a request once, however often its events arrive', async () => {
    desk.requests.push(fakeRequest({ flowId: 'A', user: '@bob:x', weStarted: false }));
    const heard = vi.fn();
    const off = onIncoming(ACCOUNT, heard);
    const first = nextChange();
    deliver('@bob:x');
    await first;

    deliver('@bob:x');
    await settle();

    expect(desk.fake.getVerificationRequests).toHaveBeenCalledTimes(2);
    expect(heard).toHaveBeenCalledTimes(1);

    off();
  });

  it('tells the incoming listeners of the account only', async () => {
    desk.requests.push(fakeRequest({ flowId: 'A', user: '@bob:x', weStarted: false }));
    const other = vi.fn();
    const off = onIncoming('someone-else', other);
    const next = nextChange();

    deliver('@bob:x');
    await next;

    expect(other).not.toHaveBeenCalled();

    off();
  });

  it('stops telling a listener that unsubscribed, and skips one that throws', async () => {
    desk.requests.push(fakeRequest({ flowId: 'A', user: '@bob:x', weStarted: false }));
    const gone = vi.fn();
    onSessionChange(gone)();
    const throwing = onSessionChange(() => {
      throw new Error('broken');
    });
    const next = nextChange();

    deliver('@bob:x');
    await next;

    expect(gone).not.toHaveBeenCalled();

    throwing();
  });

  it('forgets every session and hears nothing once stopped', async () => {
    desk.requests.push(fakeRequest({ flowId: 'A', user: '@bob:x', weStarted: false }));
    const next = nextChange();
    deliver('@bob:x');
    await next;

    desk.stop();
    deliver('@bob:x');
    await settle();

    expect(sessionOf('acct|A')).toBeUndefined();
    expect(desk.fake.getVerificationRequests).toHaveBeenCalledTimes(1);
  });
});
