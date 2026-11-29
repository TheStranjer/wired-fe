/**
 * Tests for starting a verification (WFE-393): asking one or all of the
 * account's own devices, and asking another user in a room, with the answers
 * that mean the machine or the room could not do it. The machine, the host
 * and the wasm module are fakes.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { machineFor } from './machineOwner';
import { requestOwnDevice, requestUser } from './verification';
import { ACCOUNT, type Desk, startDesk } from './verificationFixtures';
import { setHost } from './verificationStore';
import {
  Id,
  OtherUserIdentity,
  OwnUserIdentity,
  fakeRequest,
  out,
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

describe(requestOwnDevice, () => {
  let desk: Desk<ReturnType<typeof fakeMachine>>;

  beforeEach(() => {
    desk = startDesk(fakeMachine());
  });

  afterEach(() => {
    desk.stop();
  });

  it('asks one device and sends the request that asks it', async () => {
    const request = fakeRequest({
      flowId: 'F1',
      user: '@me:x',
      device: 'DEV2',
      weStarted: true,
      phase: 0,
    });
    desk.requests.push(request);
    desk.devices.set('DEV2', { requestVerification: () => [request, out('ask')] });

    const session = await requestOwnDevice(ACCOUNT, 'DEV2');

    expect(desk.fake.getDevice).toHaveBeenCalledExactlyOnceWith(new Id('@me:x'), new Id('DEV2'));
    expect(session).toStrictEqual({
      id: 'acct|F1',
      otherUser: '@me:x',
      otherDevice: 'DEV2',
      direction: 'outgoing',
      phase: 'requested',
    });
    expect(desk.host.send).toHaveBeenCalledExactlyOnceWith(ACCOUNT, [out('ask')]);
  });

  it('is null for a device the machine does not know', async () => {
    await expect(requestOwnDevice(ACCOUNT, 'NOPE')).resolves.toBeNull();
    expect(desk.host.send).not.toHaveBeenCalled();
  });

  it('is null when the account has no identity of its own yet', async () => {
    await expect(requestOwnDevice(ACCOUNT)).resolves.toBeNull();
  });

  it('is null when the identity of the account is not its own', async () => {
    desk.identities.set('@me:x', new OtherUserIdentity());

    await expect(requestOwnDevice(ACCOUNT)).resolves.toBeNull();
  });

  it('is null when the machine is not open', async () => {
    vi.mocked(machineFor).mockReturnValue(null);

    await expect(requestOwnDevice(ACCOUNT)).resolves.toBeNull();
  });

  it('follows a request it already follows once, however often it is made', async () => {
    const request = fakeRequest({ flowId: 'F3', user: '@me:x', weStarted: true, phase: 0 });
    desk.requests.push(request);
    desk.identities.set('@me:x', new OwnUserIdentity([request, out('ask')]));

    const first = await requestOwnDevice(ACCOUNT);
    request.state.phase = 2;
    const second = await requestOwnDevice(ACCOUNT);

    expect(first?.id).toBe('acct|F3');
    expect(second).toMatchObject({ id: 'acct|F3', phase: 'ready' });
  });

  it('asks all devices through the identity of the account', async () => {
    const request = fakeRequest({ flowId: 'F2', user: '@me:x', weStarted: true, phase: 0 });
    desk.identities.set('@me:x', new OwnUserIdentity([request, out('ask-all')]));

    const session = await requestOwnDevice(ACCOUNT);

    expect(session?.id).toBe('acct|F2');
    expect(desk.host.send).toHaveBeenCalledExactlyOnceWith(ACCOUNT, [out('ask-all')]);
  });
});

describe(requestUser, () => {
  let desk: Desk<ReturnType<typeof fakeMachine>>;
  const other = new OtherUserIdentity();

  beforeEach(() => {
    desk = startDesk(fakeMachine());
    other.requestVerification.mockReset();
  });

  afterEach(() => {
    desk.stop();
  });

  it('posts the request in the room and follows the request of that event', async () => {
    const request = fakeRequest({ flowId: '$ev', user: '@bob:x', weStarted: true, phase: 0 });
    other.requestVerification.mockReturnValue(request);
    desk.identities.set('@bob:x', other);

    const session = await requestUser(ACCOUNT, '@bob:x', '!dm:x');

    expect(desk.host.sendRoomEvent).toHaveBeenCalledExactlyOnceWith(
      ACCOUNT,
      '!dm:x',
      expect.stringContaining('"to":"@bob:x"'),
    );
    expect(other.requestVerification).toHaveBeenCalledExactlyOnceWith(
      new Id('!dm:x'),
      new Id('$ev'),
    );
    expect(session).toStrictEqual({
      id: 'acct|$ev',
      otherUser: '@bob:x',
      direction: 'outgoing',
      phase: 'requested',
    });
    expect(desk.host.send).toHaveBeenCalledExactlyOnceWith(ACCOUNT, []);
  });

  it('is null, and posts nothing, for a user whose identity is not known', async () => {
    await expect(requestUser(ACCOUNT, '@bob:x', '!dm:x')).resolves.toBeNull();
    expect(desk.host.sendRoomEvent).not.toHaveBeenCalled();
  });

  it('is null for the account itself, which is not another user', async () => {
    desk.identities.set(
      '@me:x',
      new OwnUserIdentity([fakeRequest({ flowId: 'F', user: '@me:x', weStarted: true }), out('x')]),
    );

    await expect(requestUser(ACCOUNT, '@me:x', '!dm:x')).resolves.toBeNull();
    expect(desk.host.sendRoomEvent).not.toHaveBeenCalled();
  });

  it('is null when the request did not go into the room', async () => {
    desk.identities.set('@bob:x', other);
    desk.host.sendRoomEvent.mockResolvedValue(null);

    await expect(requestUser(ACCOUNT, '@bob:x', '!dm:x')).resolves.toBeNull();
    expect(other.requestVerification).not.toHaveBeenCalled();
  });

  it('is null when the module has no host to post through', async () => {
    desk.identities.set('@bob:x', other);
    setHost(null);

    await expect(requestUser(ACCOUNT, '@bob:x', '!dm:x')).resolves.toBeNull();
  });

  it('is null when the machine is not open', async () => {
    vi.mocked(machineFor).mockReturnValue(null);

    await expect(requestUser(ACCOUNT, '@bob:x', '!dm:x')).resolves.toBeNull();
  });
});
