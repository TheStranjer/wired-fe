/**
 * Tests for who an encrypted send shares the room key with and how (WFE-391):
 * the invited members depend on the history visibility, which the library is
 * told; the room's rotation and the sharing strategy reach the library's
 * settings. The machine, the library and `fetch` are fakes.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { machineFor } from './crypto/machineOwner';
import { ensureFullMembers } from './crypto/tracking';
import { FAKE_LIB, type Log, fakeMachine, logFetch, withMachine } from './encryptedFakes';
import { sendText } from './send';
import { BOB, EVE, LAIN, encryptedDesk, encryption, visibility } from '../test/matrixEncryptedRoom';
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

describe('the room key of an encrypted send', () => {
  beforeEach(() => {
    vi.mocked(machineFor).mockReset();
    vi.mocked(ensureFullMembers).mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each([
    [undefined, true, 12],
    ['shared', true, 12],
    ['invited', true, 10],
    ['world_readable', true, 13],
    ['joined', false, 11],
  ])(
    'with history visibility %s the invited are shared with: %s; the library is told %s',
    async (value, withInvited, library) => {
      const { desk, seen } = withMachine(
        encryptedDesk(value === undefined ? [] : [visibility(value)]),
      );

      await send(desk);

      const users = withInvited ? [LAIN, BOB, EVE] : [LAIN, BOB];

      expect(seen.claimed).toStrictEqual([users]);
      expect(seen.shared[0]?.users).toStrictEqual(users);
      expect(seen.shared[0]?.settings.historyVisibility).toBe(library);
    },
  );

  it("gives the library the room's algorithm, rotation, and sharing with unverified users", async () => {
    const { desk, seen } = withMachine(encryptedDesk());

    await send(desk);

    expect(seen.shared[0]?.settings).toMatchObject({
      algorithm: 1,
      historyVisibility: 12,
      rotationPeriod: 604_800_000_000n,
      rotationPeriodMessages: 100n,
      sharingStrategy: 'errorOnUnverifiedUserProblem',
    });
  });

  it('turns the rotation of m.room.encryption into microseconds and a message count', async () => {
    const log: Log = [];
    const { machine, seen } = fakeMachine(log);
    vi.mocked(machineFor).mockResolvedValue(machine);
    vi.mocked(ensureFullMembers).mockResolvedValue(true);
    logFetch(log);
    const rotated = encryption({ rotation_period_ms: 1000, rotation_period_msgs: 5 });
    const desk = sendDesk(roomSync({ state: [rotated, memberEvent(LAIN, 'lain')] }));

    await send(desk);

    expect(seen.shared[0]?.settings).toMatchObject({
      rotationPeriod: 1_000_000n,
      rotationPeriodMessages: 5n,
    });
  });
});
