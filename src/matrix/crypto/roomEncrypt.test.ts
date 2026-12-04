/**
 * Tests for the refusals of `encryptForRoom` that a send does not reach
 * (WFE-391): a room that is not encrypted, and a room that is gone once its
 * member list was fetched. The whole path is in ../send.encrypted.test.ts.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { machineFor } from './machineOwner';
import { encryptForRoom } from './roomEncrypt';
import { ensureFullMembers } from './tracking';
import { initialAppState } from '../../state/appState';
import { sendDesk } from '../../test/matrixSend';
import { ACCOUNT, ROOM_ID, roomSync } from '../../test/roomWindow';
import { FAKE_LIB, fakeMachine } from '../encryptedFakes';

vi.mock(import('../../crypto/load'), () => ({
  loadCrypto: async () => await Promise.resolve(FAKE_LIB as never),
}));
vi.mock(import('./machineOwner'), () => ({
  startMachine: vi.fn(),
  startedKeys: vi.fn(),
  stopMachine: vi.fn(),
  forgetCryptoStore: vi.fn(),
  machineFor: vi.fn(),
  machineStateFor: vi.fn(),
}));
vi.mock(import('./tracking'), async (original) => ({
  ...(await original()),
  ensureFullMembers: vi.fn(),
  trackMembers: vi.fn(),
}));

/** The job of encrypting for {@link roomId} as lain. */
function job(roomId: string): Parameters<typeof encryptForRoom>[1] {
  return { accountKey: ACCOUNT.key, roomId, content: { body: 'x' } };
}

describe(encryptForRoom, () => {
  beforeEach(() => {
    vi.mocked(machineFor).mockResolvedValue(fakeMachine([]).machine);
    vi.mocked(ensureFullMembers).mockResolvedValue(true);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('refuses a room that has no m.room.encryption event', async () => {
    const desk = sendDesk(roomSync({}));
    const deps = { refresher: null, dispatch: desk.dispatch, getState: desk.state };

    const result = await encryptForRoom(deps, job(ROOM_ID));

    expect(result).toStrictEqual({
      ok: false,
      error: "Encryption isn't ready, so nothing was sent to this encrypted room",
    });
  });

  it('refuses when the account is not signed in', async () => {
    const deps = { refresher: null, dispatch: vi.fn(), getState: initialAppState };

    const result = await encryptForRoom(deps, job(ROOM_ID));

    expect(result).toMatchObject({ ok: false });
    expect(machineFor).not.toHaveBeenCalled();
  });

  it('refuses a room the state no longer holds', async () => {
    const desk = sendDesk(roomSync({}));
    const deps = { refresher: null, dispatch: desk.dispatch, getState: desk.state };

    const result = await encryptForRoom(deps, job('!gone:wired.example'));

    expect(result).toMatchObject({ ok: false });
  });
});
