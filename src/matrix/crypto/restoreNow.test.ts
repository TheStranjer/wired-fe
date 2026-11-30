/**
 * Tests for restoring the room keys of an account on request (WFE-398): the
 * count it says, the one line a failure says, and why it refuses to start (a
 * restore already running, the backup off, the machine not open). The machine,
 * the library module and the backup calls are fakes.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { setBackupStatus } from './backupStore';
import { machineFor, machineStateFor } from './machineOwner';
import { DOWN, type restoreMachine } from './restoreFakes';
import { restoreNow } from './restoreTrigger';
import { type World, prepareWorld } from './restoreTriggerKit';
import { getBackedUpKeys } from '../../api/matrix/keyBackup';
import { matrixSetup } from '../../test/matrixSession';
import { statusLines } from '../../test/refreshHarness';

vi.mock(import('../../crypto/load'), () => ({ loadCrypto: vi.fn() }));
vi.mock(import('./machineOwner'), () => ({ machineFor: vi.fn(), machineStateFor: vi.fn() }));
vi.mock(import('../../api/matrix/keyBackup'), () => ({
  getBackedUpKeys: vi.fn(),
  getBackupVersion: vi.fn(),
  createBackupVersion: vi.fn(),
}));

const HANDLE = '@lain@wired.example';

describe('restoring keys on request', () => {
  let world: World;

  beforeEach(() => {
    world = prepareWorld(matrixSetup());
    setBackupStatus(world.setup.key, 'enabled');
  });

  afterEach(() => {
    setBackupStatus(world.setup.key, 'off');
  });

  it('says the count and answers null', async () => {
    await expect(restoreNow(world.setup.deps, world.setup.key)).resolves.toBeNull();

    expect(statusLines(world.setup.actions)).toStrictEqual([`Restored 3 room keys for ${HANDLE}`]);
  });

  it('says in one line that it failed, and keeps sync out of it', async () => {
    vi.mocked(getBackedUpKeys).mockResolvedValue(DOWN);

    await expect(restoreNow(world.setup.deps, world.setup.key)).resolves.toBeNull();

    expect(statusLines(world.setup.actions)).toStrictEqual([
      `Room keys could not be restored for ${HANDLE}`,
    ]);
  });

  it('says in one line that it failed when something throws', async () => {
    vi.mocked(machineStateFor).mockImplementation(() => {
      throw new Error('boom');
    });

    await expect(restoreNow(world.setup.deps, world.setup.key)).resolves.toBeNull();

    expect(statusLines(world.setup.actions)).toStrictEqual([
      `Room keys could not be restored for ${HANDLE}`,
    ]);
  });

  it('refuses while a restore of the account is running', async () => {
    let release: (value: ReturnType<typeof restoreMachine>['machine']) => void = () => undefined;
    vi.mocked(machineFor).mockReturnValue(
      new Promise((resolve) => {
        release = resolve;
      }),
    );
    const first = restoreNow(world.setup.deps, world.setup.key);

    const second = restoreNow(world.setup.deps, world.setup.key);
    release(world.fake.machine);
    await first;

    await expect(second).resolves.toBe(`Room keys are already being restored for ${HANDLE}`);
  });

  it('refuses when the machine is not open', async () => {
    vi.mocked(machineStateFor).mockReturnValue('opening');

    await expect(restoreNow(world.setup.deps, world.setup.key)).resolves.toBe(
      'Encryption is not running for this account',
    );
    expect(getBackedUpKeys).not.toHaveBeenCalled();
  });

  it('refuses when the machine failed to open', async () => {
    vi.mocked(machineFor).mockRejectedValue(new Error('no store'));

    await expect(restoreNow(world.setup.deps, world.setup.key)).resolves.toBe(
      'Encryption is not running for this account',
    );
  });

  it('names an account it does not know by its key', async () => {
    setBackupStatus(world.setup.key, 'off');

    await expect(restoreNow(world.setup.deps, 'ghost')).resolves.toBe(
      'Key backup is not enabled for @ghost, so there are no keys to restore',
    );
  });

  it('refuses when the backup is not enabled', async () => {
    setBackupStatus(world.setup.key, 'off');

    await expect(restoreNow(world.setup.deps, world.setup.key)).resolves.toBe(
      `Key backup is not enabled for ${HANDLE}, so there are no keys to restore`,
    );
    expect(getBackedUpKeys).not.toHaveBeenCalled();
  });
});
