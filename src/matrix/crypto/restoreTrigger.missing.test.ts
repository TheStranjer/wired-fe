/**
 * Tests for fetching one session from the key backup when an event waits for it
 * (WFE-398): once per session per load, only while the backup is enabled and no
 * full restore runs, with the waiting events decrypted again after the import,
 * and a failure that stays silent. The machine, the library module and the
 * backup calls are fakes.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { setBackupStatus } from './backupStore';
import { clearText, encrypted } from './decryptFakes';
import { decryptRoomEvents } from './decryptRoom';
import { machineFor, machineStateFor } from './machineOwner';
import { DOWN, sessionAnswer } from './restoreFakes';
import { restoreNow, startRestore } from './restoreTrigger';
import { type World, prepareWorld, settle } from './restoreTriggerKit';
import { getBackedUpKeys } from '../../api/matrix/keyBackup';
import type { AppAction } from '../../state/reducer';
import { matrixSetup } from '../../test/matrixSession';
import { statusLines } from '../../test/refreshHarness';

vi.mock(import('../../crypto/load'), () => ({ loadCrypto: vi.fn() }));
vi.mock(import('./machineOwner'), () => ({ machineFor: vi.fn(), machineStateFor: vi.fn() }));
vi.mock(import('../../api/matrix/keyBackup'), () => ({
  getBackedUpKeys: vi.fn(),
  getBackupVersion: vi.fn(),
  createBackupVersion: vi.fn(),
}));

const ROOM = '!room:x';

/** The types of the events the retries dispatched as decrypted. */
function decryptedTypes(actions: readonly AppAction[]): readonly string[] {
  return actions.flatMap((action) =>
    action.type === 'matrixDecrypted' ? action.events.map((event) => event.type) : [],
  );
}

describe('fetching a missing session from the backup', () => {
  let world: World;
  let stop: () => void;
  let counter = 0;

  /** A session id no other test used, since what was tried is kept for the load. */
  function fresh(): string {
    counter += 1;
    return `session-${String(counter)}`;
  }

  /** Has an event of {@link session} fail to decrypt for want of its key. */
  async function miss(session: string, event = '$e'): Promise<void> {
    const scope = { accountKey: world.setup.key, roomId: ROOM };
    await decryptRoomEvents(world.fake.machine, scope, [encrypted(event, session)]);
    await settle();
  }

  beforeEach(() => {
    vi.useFakeTimers();
    world = prepareWorld(matrixSetup());
    vi.mocked(getBackedUpKeys).mockResolvedValue(DOWN);
    setBackupStatus(world.setup.key, 'enabled');
    stop = startRestore(world.setup.deps);
  });

  afterEach(() => {
    stop();
    setBackupStatus(world.setup.key, 'off');
    vi.useRealTimers();
  });

  it('fetches the one session, imports it and decrypts the event again', async () => {
    const session = fresh();
    vi.mocked(getBackedUpKeys).mockResolvedValue(sessionAnswer(session));

    await miss(session);

    expect(getBackedUpKeys).toHaveBeenCalledExactlyOnceWith(expect.anything(), {
      version: '7',
      roomId: ROOM,
      sessionId: session,
    });
    expect(world.fake.imported).toHaveBeenCalledExactlyOnceWith(
      expect.anything(),
      expect.any(Function),
      '7',
    );
    expect(world.decryptor.decrypt).toHaveBeenCalledTimes(2);
  });

  it('shows the event decrypted once its key came from the backup', async () => {
    const session = fresh();
    vi.mocked(getBackedUpKeys).mockResolvedValue(sessionAnswer(session));
    world.decryptor.decrypt.mockRejectedValueOnce({ code: 0 });
    world.decryptor.outcomes.set('$e', clearText('hello'));

    await miss(session);

    expect(decryptedTypes(world.setup.actions)).toStrictEqual(['m.room.message']);
  });

  it('asks for a session at most once, however often it is missed', async () => {
    const session = fresh();
    await miss(session);

    await miss(session, '$f');
    await miss(session, '$g');

    expect(getBackedUpKeys).toHaveBeenCalledExactlyOnceWith(expect.anything(), {
      version: '7',
      roomId: ROOM,
      sessionId: session,
    });
  });

  it('says nothing when the backup has no such session', async () => {
    await miss(fresh());

    expect(world.fake.imported).not.toHaveBeenCalled();
    expect(statusLines(world.setup.actions)).toStrictEqual([]);
  });

  it('does not ask while the backup is not enabled, and asks later', async () => {
    const session = fresh();
    setBackupStatus(world.setup.key, 'off');
    await miss(session);

    expect(getBackedUpKeys).not.toHaveBeenCalled();

    setBackupStatus(world.setup.key, 'enabled');
    await miss(session, '$f');

    expect(getBackedUpKeys).toHaveBeenCalledExactlyOnceWith(expect.anything(), {
      version: '7',
      roomId: ROOM,
      sessionId: session,
    });
  });

  it('does not ask while a full restore runs', async () => {
    let release: (machine: typeof world.fake.machine) => void = () => undefined;
    vi.mocked(machineFor).mockReturnValueOnce(
      new Promise((resolve) => {
        release = resolve;
      }),
    );
    const running = restoreNow(world.setup.deps, world.setup.key);

    await miss(fresh());

    expect(getBackedUpKeys).not.toHaveBeenCalled();

    release(world.fake.machine);
    await running;
  });

  it('does not ask when the machine is not open', async () => {
    vi.mocked(machineStateFor).mockReturnValue('opening');

    await miss(fresh());

    expect(getBackedUpKeys).not.toHaveBeenCalled();
  });

  it('stays silent when asking throws', async () => {
    vi.mocked(machineStateFor).mockImplementation(() => {
      throw new Error('boom');
    });

    await miss(fresh());

    expect(statusLines(world.setup.actions)).toStrictEqual([]);
  });

  it('stops asking when told', async () => {
    stop();

    await miss(fresh());

    expect(getBackedUpKeys).not.toHaveBeenCalled();
  });
});
