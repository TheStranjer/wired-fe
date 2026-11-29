/**
 * Tests for passing in-room verification events to the Olm machine (WFE-393):
 * the verification events of a response's room timelines go to
 * `receiveVerificationEvent` in order, decrypted ones as they were sent in the
 * clear, other events stay out, a request that arrived in a room is announced,
 * and nothing that goes wrong stops the sync. The machine and the wasm module
 * are fakes.
 */
import * as v from 'valibot';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { onIncoming } from './verification';
import { ACCOUNT, type Desk, startDesk } from './verificationFixtures';
import { feedRoomVerification } from './verificationRoom';
import { SyncResponseSchema } from '../../api/schemas/matrix/sync';
import { loadCrypto } from '../../crypto/load';
import { Id, fakeRequest } from '../../test/verificationFakes';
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

/** A timeline event. */
function event(id: string, type: string, content: Record<string, unknown> = {}) {
  return { event_id: id, type, sender: '@bob:x', origin_server_ts: 1, content };
}

/** A parsed response whose joined rooms have the given timelines. */
function response(rooms: Record<string, readonly unknown[]>) {
  const join = Object.fromEntries(
    Object.entries(rooms).map(([id, events]) => [id, { timeline: { events } }]),
  );
  return v.parse(SyncResponseSchema, { next_batch: 's1', rooms: { join } });
}

describe(feedRoomVerification, () => {
  let desk: Desk<ReturnType<typeof fakeMachine>>;

  beforeEach(() => {
    desk = startDesk(fakeMachine());
  });

  afterEach(() => {
    desk.stop();
  });

  it('gives the machine the verification events of the room timelines, in order', async () => {
    const start = event('$1', 'm.key.verification.start');
    const ask = event('$2', 'm.room.message', { msgtype: 'm.key.verification.request' });
    const other = event('$3', 'm.key.verification.done');

    const taken = await feedRoomVerification(
      desk.machine,
      ACCOUNT,
      response({ '!a:x': [start, ask], '!b:x': [other] }),
    );

    expect(taken).toBe(true);
    expect(desk.fake.receiveVerificationEvent.mock.calls).toStrictEqual([
      [JSON.stringify(start), new Id('!a:x')],
      [JSON.stringify(ask), new Id('!a:x')],
      [JSON.stringify(other), new Id('!b:x')],
    ]);
  });

  it('leaves other events out, and takes nothing for them', async () => {
    const text = event('$1', 'm.room.message', { msgtype: 'm.text', body: 'hi' });
    const member = event('$2', 'm.room.member');

    const taken = await feedRoomVerification(
      desk.machine,
      ACCOUNT,
      response({ '!a:x': [text, member] }),
    );

    expect(taken).toBe(false);
    expect(desk.fake.receiveVerificationEvent).not.toHaveBeenCalled();
  });

  it('does not even load the library for a response without room events', async () => {
    vi.mocked(loadCrypto).mockClear();

    await expect(
      feedRoomVerification(desk.machine, ACCOUNT, response({ '!a:x': [] })),
    ).resolves.toBe(false);
    expect(loadCrypto).not.toHaveBeenCalled();
  });

  it('passes an encrypted verification event as the decrypted event', async () => {
    const clear = JSON.stringify({ ...event('$1', 'm.key.verification.key'), room_id: '!a:x' });
    desk.fake.decryptRoomEvent.mockResolvedValue({ event: clear });
    const sealed = event('$1', 'm.room.encrypted', { algorithm: 'm.megolm.v1.aes-sha2' });

    const taken = await feedRoomVerification(desk.machine, ACCOUNT, response({ '!a:x': [sealed] }));

    expect(taken).toBe(true);
    expect(desk.fake.decryptRoomEvent).toHaveBeenCalledExactlyOnceWith(
      JSON.stringify(sealed),
      new Id('!a:x'),
      expect.objectContaining({ value: 0 }),
    );
    expect(desk.fake.receiveVerificationEvent).toHaveBeenCalledExactlyOnceWith(
      clear,
      new Id('!a:x'),
    );
  });

  it('leaves out an encrypted event that is not a verification', async () => {
    desk.fake.decryptRoomEvent.mockResolvedValue({
      event: JSON.stringify(event('$1', 'm.room.message', { msgtype: 'm.text' })),
    });
    const sealed = event('$1', 'm.room.encrypted');

    await expect(
      feedRoomVerification(desk.machine, ACCOUNT, response({ '!a:x': [sealed] })),
    ).resolves.toBe(false);
    expect(desk.fake.receiveVerificationEvent).not.toHaveBeenCalled();
  });

  it.each([
    [
      'cannot be decrypted',
      async () => {
        await Promise.resolve();
        throw new Error('no key');
      },
    ],
    ['decrypts to nothing readable', async () => await Promise.resolve({ event: 'not json' })],
  ])('leaves out an encrypted event that %s', async (_name, answer) => {
    desk.fake.decryptRoomEvent.mockImplementation(answer);
    const sealed = event('$1', 'm.room.encrypted');

    await expect(
      feedRoomVerification(desk.machine, ACCOUNT, response({ '!a:x': [sealed] })),
    ).resolves.toBe(false);
    expect(desk.fake.receiveVerificationEvent).not.toHaveBeenCalled();
  });

  it('goes on after an event the machine refuses', async () => {
    desk.fake.receiveVerificationEvent.mockRejectedValueOnce(new Error('bad'));
    const first = event('$1', 'm.key.verification.start');
    const second = event('$2', 'm.key.verification.key');

    const taken = await feedRoomVerification(
      desk.machine,
      ACCOUNT,
      response({ '!a:x': [first, second] }),
    );

    expect(taken).toBe(true);
    expect(desk.fake.receiveVerificationEvent).toHaveBeenCalledTimes(2);
  });

  it('announces a request that arrived in a room', async () => {
    desk.requests.push(fakeRequest({ flowId: '$ask', user: '@bob:x', weStarted: false }));
    const heard = new Promise((resolve) => {
      const off = onIncoming(ACCOUNT, (session) => {
        off();
        resolve(session);
      });
    });
    const ask = event('$ask', 'm.room.message', { msgtype: 'm.key.verification.request' });

    await feedRoomVerification(desk.machine, ACCOUNT, response({ '!a:x': [ask] }));

    await expect(heard).resolves.toMatchObject({
      id: 'acct|$ask',
      direction: 'incoming',
      phase: 'requested',
    });
  });

  it('never rejects, even when the machine breaks', async () => {
    desk.fake.getVerificationRequests.mockImplementation(() => {
      throw new Error('closed');
    });
    const start = event('$1', 'm.key.verification.start');

    await expect(
      feedRoomVerification(desk.machine, ACCOUNT, response({ '!a:x': [start] })),
    ).resolves.toBe(false);
  });

  it('never rejects, even when the library will not load', async () => {
    vi.mocked(loadCrypto).mockRejectedValueOnce(new Error('no wasm'));
    const start = event('$1', 'm.key.verification.start');

    await expect(
      feedRoomVerification(desk.machine, ACCOUNT, response({ '!a:x': [start] })),
    ).resolves.toBe(false);
  });
});
