/**
 * Tests for the key-backup upload triggers (WFE-397): the first upload when a
 * backup is enabled, the one every ten minutes (fake timers), the one after a
 * sync that brought room keys, no upload for a backup that is not enabled or
 * whose machine is gone, the status lines, and stopping. The machine owner, the backup calls and the sending are fakes.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { queueBackup } from './backup';
import { backupStatus, setBackupStatus } from './backupStore';
import { INTERVAL_MS, startBackup, triggerBackup } from './backupTrigger';
import { machineFor, machineStateFor } from './machineOwner';
import { triggerOutgoing } from './outgoingTrigger';
import { type ToDeviceEvents, publishToDeviceEvents } from './toDeviceEvents';
import { matrixSetup } from '../../test/matrixSession';
import { statusLines } from '../../test/refreshHarness';

vi.mock(import('./backup'), async () => {
  const store = await import('./backupStore');
  return {
    backupStatus: store.backupStatus,
    onBackupChange: store.onBackupChange,
    queueBackup: vi.fn(),
    resumeBackup: vi.fn(),
  };
});
vi.mock(import('./machineOwner'), () => ({ machineFor: vi.fn(), machineStateFor: vi.fn() }));
vi.mock(import('./outgoingTrigger'), () => ({ triggerOutgoing: vi.fn() }));

const MACHINE = { id: 'machine' } as never;

/** The to-device events of a batch with one event of {@link type}. */
function batch(type: string): ToDeviceEvents {
  const rawEvent = JSON.stringify({ type, sender: '@a:b', content: {} });
  return [{ rawEvent }] as unknown as ToDeviceEvents;
}

/** Lets the calls the triggers started without waiting finish. */
async function settle(): Promise<void> {
  await vi.advanceTimersByTimeAsync(0);
}

describe('key backup uploads', () => {
  let stop: (() => void) | null = null;
  let setup: ReturnType<typeof matrixSetup>;

  /** Starts the uploads of {@link setup}'s accounts. */
  function start(): void {
    stop = startBackup(setup.deps);
  }

  beforeEach(() => {
    vi.useFakeTimers();
    setup = matrixSetup();
    vi.mocked(machineStateFor).mockReset().mockReturnValue('open');
    vi.mocked(machineFor).mockReset().mockResolvedValue(MACHINE);
    vi.mocked(queueBackup).mockReset().mockResolvedValue(true);
    vi.mocked(triggerOutgoing).mockReset().mockResolvedValue(undefined);
  });

  afterEach(() => {
    stop?.();
    stop = null;
    setBackupStatus(setup.key, 'off');
    vi.useRealTimers();
  });

  it('uploads at once when the backup is enabled', async () => {
    start();

    setBackupStatus(setup.key, 'enabled');
    await settle();

    expect(queueBackup).toHaveBeenCalledExactlyOnceWith(MACHINE);
    expect(triggerOutgoing).toHaveBeenCalledExactlyOnceWith(setup.deps, setup.key);
  });

  it('uploads again every ten minutes while it is enabled', async () => {
    start();
    setBackupStatus(setup.key, 'enabled');
    await settle();

    await vi.advanceTimersByTimeAsync(INTERVAL_MS - 1);

    expect(queueBackup).toHaveBeenCalledExactlyOnceWith(MACHINE);

    await vi.advanceTimersByTimeAsync(1);

    expect(queueBackup).toHaveBeenCalledTimes(2);

    await vi.advanceTimersByTimeAsync(INTERVAL_MS);

    expect(queueBackup).toHaveBeenCalledTimes(3);
    expect(triggerOutgoing).toHaveBeenCalledTimes(3);
  });

  it('keeps one timer when two listeners hear the same change', async () => {
    start();
    const second = startBackup(setup.deps);
    setBackupStatus(setup.key, 'enabled');
    await settle();
    vi.mocked(queueBackup).mockClear();

    await vi.advanceTimersByTimeAsync(INTERVAL_MS);
    second();

    expect(queueBackup).toHaveBeenCalledExactlyOnceWith(MACHINE);
  });

  it('stops the timer when the backup is no longer enabled', async () => {
    start();
    setBackupStatus(setup.key, 'enabled');
    await settle();
    setBackupStatus(setup.key, 'off');
    vi.mocked(queueBackup).mockClear();

    await vi.advanceTimersByTimeAsync(INTERVAL_MS * 2);

    expect(queueBackup).not.toHaveBeenCalled();
  });

  it('stops every timer when it is stopped itself', async () => {
    start();
    setBackupStatus(setup.key, 'enabled');
    await settle();
    vi.mocked(queueBackup).mockClear();

    stop?.();
    await vi.advanceTimersByTimeAsync(INTERVAL_MS * 2);

    expect(queueBackup).not.toHaveBeenCalled();
  });

  it('uploads after a sync that brought room keys', async () => {
    setBackupStatus(setup.key, 'enabled');
    start();

    publishToDeviceEvents(setup.key, batch('m.room_key'));
    await settle();

    expect(queueBackup).toHaveBeenCalledExactlyOnceWith(MACHINE);
    expect(triggerOutgoing).toHaveBeenCalledExactlyOnceWith(setup.deps, setup.key);
  });

  it('uploads after forwarded room keys too', async () => {
    setBackupStatus(setup.key, 'enabled');
    start();

    publishToDeviceEvents(setup.key, batch('m.forwarded_room_key'));
    await settle();

    expect(queueBackup).toHaveBeenCalledExactlyOnceWith(MACHINE);
  });

  it.each([
    ['an event that carries no room key', batch('m.key.verification.request')],
    ['an event the machine could not read', [{ type: 1 }] as unknown as ToDeviceEvents],
    ['an event that is not JSON', [{ rawEvent: 'no' }] as unknown as ToDeviceEvents],
  ])('does not upload after %s', async (_name, events) => {
    setBackupStatus(setup.key, 'enabled');
    start();
    await settle();
    vi.mocked(queueBackup).mockClear();

    publishToDeviceEvents(setup.key, events);
    await settle();

    expect(queueBackup).not.toHaveBeenCalled();
  });

  it('does not upload room keys while the backup is not enabled', async () => {
    setBackupStatus(setup.key, 'missingKey');
    start();

    publishToDeviceEvents(setup.key, batch('m.room_key'));
    await settle();

    expect(queueBackup).not.toHaveBeenCalled();
  });

  it('sends nothing when the machine had nothing to queue', async () => {
    vi.mocked(queueBackup).mockResolvedValue(false);
    setBackupStatus(setup.key, 'enabled');

    await triggerBackup(setup.deps, setup.key);

    expect(triggerOutgoing).not.toHaveBeenCalled();
  });

  it('turns the backup off when the machine is gone', async () => {
    vi.mocked(machineStateFor).mockReturnValue(null);
    setBackupStatus(setup.key, 'enabled');

    await triggerBackup(setup.deps, setup.key);

    expect(backupStatus(setup.key)).toBe('off');
    expect(queueBackup).not.toHaveBeenCalled();
  });

  it('turns the backup off when the machine failed to open', async () => {
    vi.mocked(machineFor).mockRejectedValue(new Error('no store'));
    setBackupStatus(setup.key, 'enabled');

    await triggerBackup(setup.deps, setup.key);

    expect(backupStatus(setup.key)).toBe('off');
  });

  it('says in the status window that the key of the server backup is missing', () => {
    start();

    setBackupStatus(setup.key, 'missingKey');

    expect(statusLines(setup.actions)).toStrictEqual([
      '@lain@wired.example has a key backup whose key is not in your secret storage, so this device leaves it off',
    ]);
  });

  it('says in the status window that the setup failed, naming an unknown account by its key', () => {
    start();

    setBackupStatus('gone', 'error');

    expect(statusLines(setup.actions)).toStrictEqual(['Key backup could not be set up for @gone']);
  });

  it('says nothing when the backup is enabled', async () => {
    start();

    setBackupStatus(setup.key, 'enabled');
    await settle();

    expect(statusLines(setup.actions)).toStrictEqual([]);
  });
});
