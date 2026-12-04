/**
 * Tests for sending a Matrix reaction (WFE-411): in an encrypted room an
 * `m.reaction` goes out as `m.room.encrypted` with its `m.relates_to` in the
 * clear; a room that is not encrypted and a redaction go out as they always
 * did; another tab holding the machine refuses; failures say why. The machine,
 * the library and `fetch` are fakes that write into one log.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { machineFor, machineStateFor } from './crypto/machineOwner';
import { ensureFullMembers } from './crypto/tracking';
import { FAKE_LIB, type Log, fakeMachine, logFetch, withMachine } from './encryptedFakes';
import { toggleRoomReaction } from './sendReaction';
import { encryptedDesk, encryption } from '../test/matrixEncryptedRoom';
import { TARGET, sendDesk } from '../test/matrixSend';
import { ACCOUNT, memberEvent, roomSync } from '../test/roomWindow';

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

const RELATION = { rel_type: 'm.annotation', event_id: '$1', key: '👍' };
const TOGGLE = { roomId: TARGET.roomId, eventId: '$1', key: '👍', ownReactionId: null };

describe(toggleRoomReaction, () => {
  beforeEach(() => {
    vi.mocked(machineFor).mockReset();
    vi.mocked(machineStateFor).mockReset();
    vi.mocked(ensureFullMembers).mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sends one m.room.encrypted event, the relation also in the clear, in an encrypted room', async () => {
    const { desk, log, seen, requests } = withMachine(encryptedDesk());

    const result = await toggleRoomReaction(desk.context(), ACCOUNT.key, TOGGLE);

    expect(result).toBeNull();
    expect(log.filter((entry) => entry.startsWith('PUT send '))).toStrictEqual([
      'PUT send m.room.encrypted',
    ]);
    expect(log.at(-2)).toBe('encrypt');
    expect(seen.encrypted).toStrictEqual([
      { type: 'm.reaction', text: JSON.stringify({ 'm.relates_to': RELATION }) },
    ]);
    expect(JSON.parse(requests.bodies.get('PUT send m.room.encrypted') ?? '')).toStrictEqual({
      algorithm: 'm.megolm.v1.aes-sha2',
      ciphertext: 'X',
      'm.relates_to': RELATION,
    });
  });

  it('says another tab holds the machine and sends nothing', async () => {
    vi.mocked(machineFor).mockReturnValue(null);
    vi.mocked(machineStateFor).mockReturnValue('lockedElsewhere');
    const log: Log = [];
    logFetch(log);
    const desk = sendDesk(roomSync({ state: [encryption()] }));

    const result = await toggleRoomReaction(desk.context(), ACCOUNT.key, TOGGLE);

    expect(result).toBe('Encryption is active in another tab');
    expect(log).toStrictEqual([]);
  });

  it('says why the reaction could not be encrypted', async () => {
    const log: Log = [];
    vi.mocked(machineFor).mockResolvedValue(fakeMachine(log, { shareFails: true }).machine);
    vi.mocked(ensureFullMembers).mockResolvedValue(true);
    logFetch(log);
    const desk = sendDesk(
      roomSync({ state: [encryption(), memberEvent('@lain:wired.example', 'lain')] }),
    );

    const result = await toggleRoomReaction(desk.context(), ACCOUNT.key, TOGGLE);

    expect(result).toContain('The message could not be encrypted: ');
    expect(log).not.toContain('PUT send m.room.encrypted');
  });

  it('says what the homeserver answered when it refuses the encrypted event', async () => {
    const { desk, log } = withMachine(encryptedDesk());
    logFetch(log, 'PUT send m.room.encrypted');

    const result = await toggleRoomReaction(desk.context(), ACCOUNT.key, TOGGLE);

    expect(result).toContain('down');
  });

  it('sends a plain m.reaction in a room that is not encrypted', async () => {
    const log: Log = [];
    const requests = logFetch(log);
    const desk = sendDesk(roomSync({}));

    const result = await toggleRoomReaction(desk.context(), ACCOUNT.key, TOGGLE);

    expect(result).toBeNull();
    expect(log).toStrictEqual(['PUT send m.reaction']);
    expect(JSON.parse(requests.bodies.get('PUT send m.reaction') ?? '')).toStrictEqual({
      'm.relates_to': RELATION,
    });
    expect(machineFor).not.toHaveBeenCalled();
  });

  it('says what the homeserver answered when it refuses a plain reaction', async () => {
    const log: Log = [];
    logFetch(log, 'PUT send m.reaction');
    const desk = sendDesk(roomSync({}));

    const result = await toggleRoomReaction(desk.context(), ACCOUNT.key, TOGGLE);

    expect(result).toContain('down');
  });

  it('takes back a reaction in an encrypted room by redaction, never encrypted', async () => {
    const { desk, log, requests } = withMachine(encryptedDesk());

    const result = await toggleRoomReaction(desk.context(), ACCOUNT.key, {
      ...TOGGLE,
      ownReactionId: '$mine',
    });

    expect(result).toBeNull();
    expect(log).not.toContain('encrypt');
    expect(requests.paths.some((path) => path.includes('/redact/%24mine/'))).toBe(true);
  });

  it('says the room has not loaded when the account does not have it', async () => {
    const desk = sendDesk(roomSync({}));

    const result = await toggleRoomReaction(desk.context(), ACCOUNT.key, {
      ...TOGGLE,
      roomId: '!other:wired.example',
    });

    expect(result).toBe('This room has not loaded yet, so nothing was sent');
  });
});
