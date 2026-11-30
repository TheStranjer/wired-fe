/**
 * Tests for where the restore reads backed-up keys from (WFE-398): whole when
 * the backup is small, room by room when it is large or its size is unknown,
 * rooms with undecryptable events first, and the server not answering.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  DOWN,
  SESSION,
  VERSION,
  allAnswer,
  roomAnswer,
  sessionAnswer,
  versionAnswer,
} from './restoreFakes';
import { LARGE_BACKUP, fetchScope, sourceOf } from './restoreSource';
import { getBackedUpKeys, getBackupVersion } from '../../api/matrix/keyBackup';

vi.mock(import('../../api/matrix/keyBackup'), () => ({
  getBackedUpKeys: vi.fn(),
  getBackupVersion: vi.fn(),
}));

const ACCESS = { session: SESSION, version: VERSION };

describe(fetchScope, () => {
  beforeEach(() => {
    vi.mocked(getBackedUpKeys).mockReset();
  });

  it('reads every room when the scope names none', async () => {
    vi.mocked(getBackedUpKeys).mockResolvedValue(allAnswer({ '!a:x': ['s1'] }));

    const rooms = await fetchScope(SESSION, { version: VERSION });

    expect([...(rooms?.keys() ?? [])]).toStrictEqual(['!a:x']);
    expect(getBackedUpKeys).toHaveBeenCalledExactlyOnceWith(SESSION, { version: VERSION });
  });

  it('reads one room', async () => {
    vi.mocked(getBackedUpKeys).mockResolvedValue(roomAnswer(['s1', 's2']));

    const rooms = await fetchScope(SESSION, { version: VERSION, roomId: '!a:x' });

    expect([...(rooms?.get('!a:x')?.keys() ?? [])]).toStrictEqual(['s1', 's2']);
  });

  it('reads one session', async () => {
    vi.mocked(getBackedUpKeys).mockResolvedValue(sessionAnswer('s1'));

    const rooms = await fetchScope(SESSION, { version: VERSION, roomId: '!a:x', sessionId: 's1' });

    expect(rooms?.get('!a:x')?.get('s1')).toStrictEqual({
      ephemeral: 'e',
      mac: 'm',
      ciphertext: 's1',
    });
  });

  it('is null when the server did not answer', async () => {
    vi.mocked(getBackedUpKeys).mockResolvedValue(DOWN);

    await expect(fetchScope(SESSION, { version: VERSION })).resolves.toBeNull();
  });
});

describe(sourceOf, () => {
  beforeEach(() => {
    vi.mocked(getBackedUpKeys).mockReset();
    vi.mocked(getBackupVersion).mockReset().mockResolvedValue(versionAnswer(3));
  });

  it('fetches a small backup whole, the rooms of interest first', async () => {
    vi.mocked(getBackedUpKeys).mockResolvedValue(
      allAnswer({ '!a:x': ['s1'], '!b:x': ['s2', 's3'], '!c:x': [] }),
    );

    const source = await sourceOf(ACCESS, ['!c:x', '!b:x', '!gone:x']);

    expect(source?.rooms).toStrictEqual(['!c:x', '!b:x', '!gone:x', '!a:x']);
    expect(source?.total).toBe(3);
    expect(getBackedUpKeys).toHaveBeenCalledExactlyOnceWith(SESSION, { version: VERSION });
  });

  it('hands out the sessions of a room of a whole backup, none for a room it lacks', async () => {
    vi.mocked(getBackedUpKeys).mockResolvedValue(allAnswer({ '!b:x': ['s2', 's3'] }));
    const source = await sourceOf(ACCESS, []);

    const room = await source?.get('!b:x');
    const gone = await source?.get('!gone:x');

    expect([...(room?.get('!b:x')?.keys() ?? [])]).toStrictEqual(['s2', 's3']);
    expect(gone?.size).toBe(0);
  });

  it('is null when a small backup cannot be fetched', async () => {
    vi.mocked(getBackedUpKeys).mockResolvedValue(DOWN);

    await expect(sourceOf(ACCESS, ['!a:x'])).resolves.toBeNull();
  });

  it('fetches a large backup room by room, in the order given', async () => {
    vi.mocked(getBackupVersion).mockResolvedValue(versionAnswer(LARGE_BACKUP + 1));
    vi.mocked(getBackedUpKeys).mockResolvedValue(roomAnswer(['s1']));

    const source = await sourceOf(ACCESS, ['!b:x', '!a:x']);
    const beforeGet = vi.mocked(getBackedUpKeys).mock.calls.length;
    await source?.get('!a:x');

    expect(source?.rooms).toStrictEqual(['!b:x', '!a:x']);
    expect(source?.total).toBe(LARGE_BACKUP + 1);
    expect(beforeGet).toBe(0);
    expect(getBackedUpKeys).toHaveBeenCalledExactlyOnceWith(SESSION, {
      version: VERSION,
      roomId: '!a:x',
    });
  });

  it.each([
    ['an answer without a count', versionAnswer(null)],
    ['no answer', DOWN],
  ])('goes room by room for %s', async (_name, answer) => {
    vi.mocked(getBackupVersion).mockResolvedValue(answer);

    const source = await sourceOf(ACCESS, ['!a:x']);

    expect(source).toMatchObject({ rooms: ['!a:x'], total: null });
    expect(getBackedUpKeys).not.toHaveBeenCalled();
  });
});
