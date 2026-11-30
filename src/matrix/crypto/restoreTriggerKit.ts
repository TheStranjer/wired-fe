/**
 * Helpers of the restore trigger tests (WFE-398): a machine that both restores
 * and decrypts for the signed-in account the test passes in, and the mocked
 * calls reset to their defaults (the machine is open, the backup holds three
 * keys and the server answers every read with {@link ROOM_KEYS}). The tests
 * mock the modules; this file only uses them.
 */
import { vi } from 'vitest';

import { CRYPTO, fakeMachine } from './decryptFakes';
import { machineFor, machineStateFor } from './machineOwner';
import { type FakeRestoreMachine, allAnswer, restoreMachine, versionAnswer } from './restoreFakes';
import { getBackedUpKeys, getBackupVersion } from '../../api/matrix/keyBackup';
import { loadCrypto } from '../../crypto/load';
import type { AppAction } from '../../state/reducer';
import type { RefreshDeps } from '../../state/refreshSession';

/** What the server answers a read for every room with. */
const ROOM_KEYS = allAnswer({ '!a:x': ['s1'], '!b:x': ['s2', 's3'] });

/** The decrypting half of the machine. */
type Decryptor = ReturnType<typeof fakeMachine>;

/** The signed-in account a test brings: its deps, key and the actions they were asked for. */
type Account = {
  readonly deps: RefreshDeps;
  readonly key: string;
  readonly actions: readonly AppAction[];
};

/** A signed-in lain, her machine, and what it decrypts. */
export type World = {
  readonly setup: Account;
  readonly fake: FakeRestoreMachine;
  readonly decryptor: Decryptor;
};

/** Resets the mocked calls and makes a world over {@link setup}. */
export function prepareWorld(setup: Account): World {
  const decryptor = fakeMachine();
  const fake = restoreMachine({ extra: { decryptRoomEvent: decryptor.decrypt } });
  vi.mocked(loadCrypto)
    .mockReset()
    .mockResolvedValue(CRYPTO as never);
  vi.mocked(machineStateFor).mockReset().mockReturnValue('open');
  vi.mocked(machineFor).mockReset().mockResolvedValue(fake.machine);
  vi.mocked(getBackupVersion).mockReset().mockResolvedValue(versionAnswer(3));
  vi.mocked(getBackedUpKeys).mockReset().mockResolvedValue(ROOM_KEYS);
  return { setup, fake, decryptor };
}

/** Lets the calls the triggers started without waiting finish. */
export async function settle(): Promise<void> {
  await vi.advanceTimersByTimeAsync(0);
}
