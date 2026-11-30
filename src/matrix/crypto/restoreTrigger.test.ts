/**
 * Tests for the key restore of an account (WFE-398): it starts when the backup
 * turns on after a recovery unlock and on request, says its progress and its
 * count in the status window, tries the rooms with undecryptable events first,
 * decrypts the waiting events again after the import, and says in one line when
 * it fails. The machine, the library module and the backup calls are fakes.
 */
import * as v from 'valibot';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { setBackupStatus } from './backupStore';
import { clearText, encrypted } from './decryptFakes';
import { decryptRoomEvents } from './decryptRoom';
import { notifyUnlocked, takeUnlocked } from './recoveryUnlocked';
import { allAnswer, roomAnswer, versionAnswer } from './restoreFakes';
import { LARGE_BACKUP } from './restoreSource';
import { restoreNow, startRestore } from './restoreTrigger';
import { type World, prepareWorld, settle } from './restoreTriggerKit';
import { getBackedUpKeys, getBackupVersion } from '../../api/matrix/keyBackup';
import { SyncResponseSchema } from '../../api/schemas/matrix/sync';
import type { AppAction } from '../../state/reducer';
import { matrixSetup } from '../../test/matrixSession';
import { statusLines } from '../../test/refreshHarness';
import { ROOM_ID } from '../../test/roomWindow';

vi.mock(import('../../crypto/load'), () => ({ loadCrypto: vi.fn() }));
vi.mock(import('./machineOwner'), () => ({ machineFor: vi.fn(), machineStateFor: vi.fn() }));
vi.mock(import('../../api/matrix/keyBackup'), () => ({
  getBackedUpKeys: vi.fn(),
  getBackupVersion: vi.fn(),
  createBackupVersion: vi.fn(),
}));

const HANDLE = '@lain@wired.example';

/** The room and the `[event id, type]` of each event of each action that dispatched decrypted events. */
function decryptedEvents(actions: readonly AppAction[]): readonly unknown[] {
  return actions.flatMap((action) =>
    action.type === 'matrixDecrypted'
      ? [[action.roomId, action.events.map((event) => [event.event_id, event.type])]]
      : [],
  );
}

/** The rooms {@link world}'s account is in, as a `/sync` delivers them. */
function join(world: World, ...rooms: readonly string[]): void {
  const empty = {
    state: { events: [] },
    timeline: { events: [], limited: false, prev_batch: 'p1' },
    ephemeral: { events: [] },
    account_data: { events: [] },
  };
  const response = v.parse(SyncResponseSchema, {
    next_batch: 's1',
    rooms: { join: Object.fromEntries(rooms.map((room) => [room, empty])) },
  });
  world.setup.deps.dispatch({ type: 'matrixSynced', accountKey: world.setup.key, response });
}

describe('the key restore', () => {
  let world: World;
  let stop: (() => void) | null = null;

  beforeEach(() => {
    vi.useFakeTimers();
    world = prepareWorld(matrixSetup());
  });

  afterEach(() => {
    stop?.();
    stop = null;
    setBackupStatus(world.setup.key, 'off');
    takeUnlocked(world.setup.key);
    vi.useRealTimers();
  });

  it('starts when the backup turns on after an unlock, and says progress and the count', async () => {
    const ids = Array.from({ length: 480 }, (_, index) => `s${String(index)}`);
    vi.mocked(getBackupVersion).mockResolvedValue(versionAnswer(480));
    vi.mocked(getBackedUpKeys).mockResolvedValue(allAnswer({ '!a:x': ids }));
    stop = startRestore(world.setup.deps);

    notifyUnlocked(world.setup.key);
    setBackupStatus(world.setup.key, 'enabled');
    await settle();

    expect(statusLines(world.setup.actions)).toStrictEqual([
      'Restoring keys: 100 / 480',
      'Restoring keys: 200 / 480',
      'Restoring keys: 300 / 480',
      'Restoring keys: 400 / 480',
      `Restored 480 room keys for ${HANDLE}`,
    ]);
  });

  it('does not start when the backup turns on without an unlock', async () => {
    stop = startRestore(world.setup.deps);

    setBackupStatus(world.setup.key, 'enabled');
    await settle();

    expect(getBackedUpKeys).not.toHaveBeenCalled();
    expect(statusLines(world.setup.actions)).toStrictEqual([]);
  });

  it('does not start when an unlocked account has its backup left off', async () => {
    stop = startRestore(world.setup.deps);

    notifyUnlocked(world.setup.key);
    setBackupStatus(world.setup.key, 'missingKey');
    await settle();

    expect(getBackedUpKeys).not.toHaveBeenCalled();
  });

  it('stops starting restores when told', async () => {
    startRestore(world.setup.deps)();

    notifyUnlocked(world.setup.key);
    setBackupStatus(world.setup.key, 'enabled');
    await settle();

    expect(getBackedUpKeys).not.toHaveBeenCalled();
  });

  it('asks for the rooms with undecryptable events first, then the others', async () => {
    join(world, ROOM_ID);
    await decryptRoomEvents(
      world.fake.machine,
      { accountKey: world.setup.key, roomId: '!held:x' },
      [encrypted('$held')],
    );
    vi.mocked(getBackupVersion).mockResolvedValue(versionAnswer(LARGE_BACKUP + 1));
    vi.mocked(getBackedUpKeys).mockResolvedValue(roomAnswer(['s9']));
    setBackupStatus(world.setup.key, 'enabled');

    await restoreNow(world.setup.deps, world.setup.key);

    expect(vi.mocked(getBackedUpKeys).mock.calls.map(([, scope]) => scope.roomId)).toStrictEqual([
      '!held:x',
      ROOM_ID,
    ]);
  });

  it('decrypts the events waiting for an imported session', async () => {
    const scope = { accountKey: world.setup.key, roomId: '!a:x' };
    await decryptRoomEvents(world.fake.machine, scope, [
      encrypted('$e', 's1'),
      encrypted('$f', 'other'),
    ]);
    world.decryptor.outcomes.set('$e', clearText('hello'));
    setBackupStatus(world.setup.key, 'enabled');

    await restoreNow(world.setup.deps, world.setup.key);

    expect(decryptedEvents(world.setup.actions)).toStrictEqual([
      ['!a:x', [['$e', 'm.room.message']]],
    ]);
  });
});
