/**
 * Tests for restoring room keys from the backup (WFE-398): a full restore with
 * its progress, the order of the rooms of a large backup, the retry after each
 * import, the one-session fetch, and failures that come back as a null result
 * with what was imported kept. The machine, the library module and the
 * backup endpoints are fakes.
 */
import { type Mock, beforeEach, describe, expect, it, vi } from 'vitest';

import type { BackupTarget } from './backupKeys';
import { CRYPTO } from './decryptFakes';
import { type RestoreHooks, restoreAll, restoreOne } from './restore';
import {
  DOWN,
  SESSION,
  VERSION,
  type FakeRestoreMachine,
  allAnswer,
  restoreMachine,
  roomAnswer,
  sessionAnswer,
  versionAnswer,
} from './restoreFakes';
import { LARGE_BACKUP } from './restoreSource';
import { getBackedUpKeys, getBackupVersion } from '../../api/matrix/keyBackup';
import { loadCrypto } from '../../crypto/load';

vi.mock(import('../../crypto/load'), () => ({ loadCrypto: vi.fn() }));
vi.mock(import('../../api/matrix/keyBackup'), () => ({
  getBackedUpKeys: vi.fn(),
  getBackupVersion: vi.fn(),
}));

/** The target over {@link fake}. */
function target(fake: FakeRestoreMachine): BackupTarget {
  return {
    accountKey: 'acct',
    userId: '@lain:wired.example',
    machine: fake.machine,
    session: SESSION,
  };
}

/** Hooks that record what they hear. */
function hooks(rooms: readonly string[] = []): RestoreHooks & {
  progress: Mock<RestoreHooks['progress']>;
  retry: Mock<RestoreHooks['retry']>;
} {
  return {
    rooms,
    progress: vi.fn(),
    retry: vi.fn<RestoreHooks['retry']>().mockResolvedValue(undefined),
  };
}

/** Puts the mocked calls back to their defaults. */
function resetMocks(): void {
  vi.mocked(loadCrypto)
    .mockReset()
    .mockResolvedValue(CRYPTO as never);
  vi.mocked(getBackedUpKeys).mockReset();
  vi.mocked(getBackupVersion).mockReset().mockResolvedValue(versionAnswer(3));
}

describe(restoreAll, () => {
  beforeEach(resetMocks);

  it('imports a whole backup, reporting progress and retrying what it imported', async () => {
    vi.mocked(getBackedUpKeys).mockResolvedValue(
      allAnswer({ '!a:x': ['s1'], '!b:x': ['s2', 's3'] }),
    );
    const fake = restoreMachine();
    const heard = hooks(['!gone:x']);

    const result = await restoreAll(target(fake), heard);

    expect(result).toStrictEqual({ imported: 3, failed: 0 });
    expect(heard.progress.mock.calls).toStrictEqual([
      [1, 3],
      [1, 3],
      [2, 3],
      [3, 3],
      [3, 3],
    ]);
    expect(heard.retry.mock.calls).toStrictEqual([
      [new Map([['!a:x', new Set(['s1'])]])],
      [new Map([['!b:x', new Set(['s2', 's3'])]])],
    ]);
  });

  it('counts the sessions that did not decrypt', async () => {
    vi.mocked(getBackedUpKeys).mockResolvedValue(allAnswer({ '!a:x': ['s1', 'bad'] }));

    const result = await restoreAll(target(restoreMachine()), hooks());

    expect(result).toStrictEqual({ imported: 1, failed: 1 });
  });

  it('skips a room with no keys', async () => {
    vi.mocked(getBackedUpKeys).mockResolvedValue(allAnswer({ '!a:x': [] }));
    const fake = restoreMachine();

    await expect(restoreAll(target(fake), hooks())).resolves.toStrictEqual({
      imported: 0,
      failed: 0,
    });
    expect(fake.imported).not.toHaveBeenCalled();
  });

  it('fetches a large backup room by room, the rooms with undecryptable events first', async () => {
    vi.mocked(getBackupVersion).mockResolvedValue(versionAnswer(LARGE_BACKUP + 1));
    vi.mocked(getBackedUpKeys).mockResolvedValue(roomAnswer(['s1']));
    const fake = restoreMachine();
    const heard = hooks(['!held:x', '!other:x']);

    const result = await restoreAll(target(fake), heard);

    expect(result).toStrictEqual({ imported: 2, failed: 0 });
    expect(vi.mocked(getBackedUpKeys).mock.calls.map(([, scope]) => scope.roomId)).toStrictEqual([
      '!held:x',
      '!other:x',
    ]);
    expect(heard.progress).toHaveBeenLastCalledWith(2, LARGE_BACKUP + 1);
  });

  it('stops with null, keeping what came before, when a room cannot be fetched', async () => {
    vi.mocked(getBackupVersion).mockResolvedValue(versionAnswer(null));
    vi.mocked(getBackedUpKeys)
      .mockResolvedValueOnce(roomAnswer(['s1']))
      .mockResolvedValue(DOWN);
    const fake = restoreMachine();

    const result = await restoreAll(target(fake), hooks(['!a:x', '!b:x', '!c:x']));

    expect(result).toBeNull();
    expect(fake.imported).toHaveBeenCalledExactlyOnceWith(
      expect.anything(),
      expect.any(Function),
      VERSION,
    );
    expect(getBackedUpKeys).toHaveBeenCalledTimes(2);
  });

  it('is null when the backup cannot be fetched', async () => {
    vi.mocked(getBackedUpKeys).mockResolvedValue(DOWN);

    await expect(restoreAll(target(restoreMachine()), hooks())).resolves.toBeNull();
  });

  it('is null when the machine holds no backup key', async () => {
    await expect(
      restoreAll(target(restoreMachine({ keyless: true })), hooks()),
    ).resolves.toBeNull();
    expect(getBackedUpKeys).not.toHaveBeenCalled();
  });

  it('is null when the machine refuses the import', async () => {
    vi.mocked(getBackedUpKeys).mockResolvedValue(allAnswer({ '!a:x': ['s1'] }));
    const fake = restoreMachine();
    fake.imported.mockRejectedValue(new Error('refused'));

    await expect(restoreAll(target(fake), hooks())).resolves.toBeNull();
  });
});

describe(restoreOne, () => {
  beforeEach(resetMocks);

  const WANTED = { roomId: '!a:x', sessionId: 's1' };

  it('fetches the one session, imports it and retries its events', async () => {
    vi.mocked(getBackedUpKeys).mockResolvedValue(sessionAnswer('s1'));
    const fake = restoreMachine();
    const retry = vi.fn().mockResolvedValue(undefined);

    await expect(restoreOne(target(fake), WANTED, retry)).resolves.toBe(true);

    expect(getBackedUpKeys).toHaveBeenCalledExactlyOnceWith(SESSION, { version: '7', ...WANTED });
    expect(retry).toHaveBeenCalledExactlyOnceWith(new Map([['!a:x', new Set(['s1'])]]));
  });

  it('is false when the backup has no such session', async () => {
    vi.mocked(getBackedUpKeys).mockResolvedValue(DOWN);
    const fake = restoreMachine();

    await expect(restoreOne(target(fake), WANTED, vi.fn())).resolves.toBe(false);
    expect(fake.imported).not.toHaveBeenCalled();
  });

  it('is false when the session does not decrypt', async () => {
    vi.mocked(getBackedUpKeys).mockResolvedValue(sessionAnswer('bad'));

    await expect(
      restoreOne(target(restoreMachine()), WANTED, vi.fn().mockResolvedValue(undefined)),
    ).resolves.toBe(false);
  });

  it('is false when anything fails', async () => {
    await expect(
      restoreOne(target(restoreMachine({ keyless: true })), WANTED, vi.fn()),
    ).resolves.toBe(false);
  });
});
