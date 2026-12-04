/**
 * Tests for the refusals and failures of a send into an encrypted Matrix room
 * (WFE-391): another tab holding the machine, a machine that did not open, no
 * member list, an unknown algorithm, requests that do not go through, the retry
 * of a failed message, and a plaintext room left alone. The machine, the
 * library and `fetch` are fakes that write into one log.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { machineFor, machineStateFor } from './crypto/machineOwner';
import { ensureFullMembers } from './crypto/tracking';
import { FAKE_LIB, type Log, fakeMachine, logFetch, withMachine } from './encryptedFakes';
import { retryText, sendText } from './send';
import { LAIN, encryptedDesk, encryption, txnOf } from '../test/matrixEncryptedRoom';
import { type SendDesk, TARGET, sendDesk } from '../test/matrixSend';
import { memberEvent, roomSync } from '../test/roomWindow';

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

describe('refusals and failures of a send to an encrypted room', () => {
  beforeEach(() => {
    vi.mocked(machineFor).mockReset();
    vi.mocked(machineStateFor).mockReset();
    vi.mocked(ensureFullMembers).mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('refuses when another tab holds the machine: nothing goes out, and the echo fails', async () => {
    vi.mocked(machineFor).mockReturnValue(null);
    vi.mocked(machineStateFor).mockReturnValue('lockedElsewhere');
    const log: Log = [];
    logFetch(log);
    const desk = sendDesk(roomSync({ state: [encryption()] }));

    const result = await send(desk);

    expect(result).toBe('Encryption is active in another tab');
    expect(log).toStrictEqual([]);
    expect([...desk.timeline().byId.values()]).toMatchObject([{ state: 'failed' }]);
  });

  it('says encryption is not ready when the machine did not open', async () => {
    vi.mocked(machineFor).mockRejectedValue(new Error('no store'));
    vi.mocked(machineStateFor).mockReturnValue('failed');
    const desk = sendDesk(roomSync({ state: [encryption()] }));

    const result = await send(desk);

    expect(result).toBe("Encryption isn't ready, so nothing was sent to this encrypted room");
  });

  it('fails the echo, and sends nothing, when the member list cannot be had', async () => {
    const { desk, log } = withMachine(encryptedDesk());
    vi.mocked(ensureFullMembers).mockResolvedValue(false);

    const result = await send(desk);

    expect(result).toBe('The members of this room could not be loaded, so nothing was sent');
    expect(log).toStrictEqual([]);
    expect([...desk.timeline().byId.values()]).toMatchObject([{ state: 'failed' }]);
  });

  it('refuses an algorithm it does not know', async () => {
    vi.mocked(machineFor).mockResolvedValue(fakeMachine([]).machine);
    vi.mocked(ensureFullMembers).mockResolvedValue(true);
    const olm = encryption({ algorithm: 'm.olm.v1.curve25519-aes-sha2' });
    const desk = sendDesk(roomSync({ state: [olm] }));

    const result = await send(desk);

    expect(result).toBe(
      'This room uses encryption this client does not support (m.olm.v1.curve25519-aes-sha2), so nothing was sent',
    );
  });

  it.each([
    ['the claim', 'POST keys/claim', undefined],
    ['the key share', 'PUT sendToDevice', undefined],
    ['the room key', undefined, { shareFails: true }],
  ])(
    'fails the echo, and sends nothing, when %s does not go through',
    async (_name, failing, behaviour) => {
      const log: Log = [];
      const { machine } = fakeMachine(log, behaviour);
      vi.mocked(machineFor).mockResolvedValue(machine);
      vi.mocked(ensureFullMembers).mockResolvedValue(true);
      logFetch(log, failing);
      const desk = sendDesk(roomSync({ state: [encryption(), memberEvent(LAIN, 'lain')] }));

      const result = await send(desk);

      expect(result).toContain('The message could not be encrypted: ');
      expect(log).not.toContain('PUT send m.room.encrypted');
      expect([...desk.timeline().byId.values()]).toMatchObject([{ state: 'failed' }]);
    },
  );

  it('sends a failed message again, encrypted, under the same transaction id', async () => {
    const { desk, requests } = withMachine(encryptedDesk());
    vi.mocked(ensureFullMembers).mockResolvedValueOnce(false);
    await send(desk);
    const [txnId] = [...desk.timeline().pendingByTxn.keys()];

    const result = await retryText(desk.context(), { ...TARGET, txnId: txnId ?? '' });

    expect(result).toBeNull();
    expect(txnOf(requests.paths)).toBe(txnId);
    expect(JSON.parse(requests.bodies.get('PUT send m.room.encrypted') ?? '')).toMatchObject({
      ciphertext: 'X',
    });
  });

  it('leaves a room that is not encrypted alone: no machine, one plaintext send', async () => {
    const log: Log = [];
    logFetch(log);
    const desk = sendDesk(roomSync({}));

    await send(desk);

    expect(log).toStrictEqual(['PUT send m.room.message']);
    expect(machineFor).not.toHaveBeenCalled();
  });
});
