/**
 * Tests for sending a text message into an encrypted Matrix room (WFE-391): the
 * order claim, share, encrypt, send; the echo and the transaction id; one
 * message of a room at a time; and the refusals. The machine, the library and
 * `fetch` are fakes that write into one log. Who gets the room key is in
 * send.encrypted.keys.test.ts.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { machineFor, machineStateFor } from './crypto/machineOwner';
import { ensureFullMembers } from './crypto/tracking';
import { FAKE_LIB, withMachine } from './encryptedFakes';
import { sendText } from './send';
import { encryptedDesk, txnOf } from '../test/matrixEncryptedRoom';
import { type SendDesk, TARGET } from '../test/matrixSend';
import { ACCOUNT } from '../test/roomWindow';

vi.mock(import('../crypto/load'), () => ({
  loadCrypto: async () => await Promise.resolve(FAKE_LIB as never),
}));
vi.mock(import('./crypto/machineOwner'), () => ({
  startMachine: vi.fn(),
  startedKeys: vi.fn(),
  stopMachine: vi.fn(),
  forgetCryptoStore: vi.fn(),
  machineFor: vi.fn(),
  machineStateFor: vi.fn(),
}));
vi.mock(import('./crypto/tracking'), async (original) => ({
  ...(await original()),
  ensureFullMembers: vi.fn(),
  trackMembers: vi.fn(),
}));

/** Sends {@link text} from {@link desk}. */
async function send(desk: SendDesk, text = 'hello'): Promise<string | null> {
  return await sendText(desk.context(), { ...TARGET, text, msgtype: 'm.text' });
}

describe('sending to an encrypted room', () => {
  beforeEach(() => {
    vi.mocked(machineFor).mockReset();
    vi.mocked(machineStateFor).mockReset();
    vi.mocked(ensureFullMembers).mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('claims keys, shares the room key, encrypts, then sends m.room.encrypted', async () => {
    const { desk, log, seen, requests } = withMachine(encryptedDesk());

    const result = await send(desk);

    expect(result).toBeNull();
    expect(log).toStrictEqual([
      'track',
      'claim',
      'POST keys/claim',
      'mark claim-1',
      'share',
      'PUT sendToDevice',
      'mark to-1',
      'encrypt',
      'PUT send m.room.encrypted',
    ]);
    expect(seen.encrypted).toStrictEqual([
      { type: 'm.room.message', text: '{"msgtype":"m.text","body":"hello"}' },
    ]);
    expect(JSON.parse(requests.bodies.get('PUT send m.room.encrypted') ?? '')).toStrictEqual({
      algorithm: 'm.megolm.v1.aes-sha2',
      ciphertext: 'X',
    });
    expect(ensureFullMembers).toHaveBeenCalledExactlyOnceWith(
      ACCOUNT.key,
      TARGET.roomId,
      expect.anything(),
    );
  });

  it('skips the send of the claim when every device has a session', async () => {
    const { desk, log } = withMachine(encryptedDesk(), { noClaim: true });

    await send(desk);

    expect(log).not.toContain('POST keys/claim');
    expect(log.at(-1)).toBe('PUT send m.room.encrypted');
  });

  it('shows the plain message as the echo, under the transaction id of the send, until sync confirms it', async () => {
    const { desk, requests } = withMachine(encryptedDesk());

    await send(desk);
    const txnId = txnOf(requests.paths);

    expect(txnId).not.toBe('');
    expect([...desk.timeline().byId.values()]).toMatchObject([
      { state: 'pending', event: { content: { body: 'hello' } } },
    ]);

    desk.dispatch(desk.confirm(txnId, '$1', 'hello'));

    expect(desk.timeline().events).toStrictEqual(['$1']);
    expect(desk.timeline().pendingByTxn.size).toBe(0);
  });

  it('does one message of a room at a time: the second waits for the first to be encrypted', async () => {
    vi.useFakeTimers();
    let open = (): void => undefined;
    const gate = new Promise<void>((resolve) => {
      open = resolve;
    });
    const { desk, log } = withMachine(encryptedDesk(), {
      beforeShare: async () => {
        await gate;
      },
    });

    const first = send(desk, 'one');
    const second = send(desk, 'two');
    await vi.advanceTimersByTimeAsync(0);

    expect(log.filter((entry) => entry === 'claim')).toHaveLength(1);

    open();
    await Promise.all([first, second]);

    expect(log.filter((entry) => ['claim', 'share', 'encrypt'].includes(entry))).toStrictEqual([
      'claim',
      'share',
      'encrypt',
      'claim',
      'share',
      'encrypt',
    ]);
  });
});
