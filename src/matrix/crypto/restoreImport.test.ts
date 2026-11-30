/**
 * Tests for decrypting backed-up keys and importing them (WFE-398): the
 * machine's saved key opens each session, a session that does not open is
 * counted and skipped, the machine is given the rest, and the key's memory is
 * freed. The machine and the library module are fakes.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CRYPTO } from './decryptFakes';
import { VERSION, restoreMachine } from './restoreFakes';
import { importSessions, withBackupKey } from './restoreImport';
import { loadCrypto } from '../../crypto/load';

vi.mock(import('../../crypto/load'), () => ({ loadCrypto: vi.fn() }));

/** A session whose encrypted text is {@link text}. */
function session(text: string): { ephemeral: string; mac: string; ciphertext: string } {
  return { ephemeral: 'e', mac: 'm', ciphertext: text };
}

describe(withBackupKey, () => {
  it('hands over the saved key and its version, then frees them', async () => {
    const fake = restoreMachine();

    const held = await withBackupKey(fake.machine, async (backup) => {
      return await Promise.resolve([backup.key.decryptV1('e', 'm', 'x'), backup.version]);
    });

    expect(held).toStrictEqual(['{"session_key":"key-x"}', VERSION]);
    expect(fake.keysFree).toHaveBeenCalledExactlyOnceWith();
  });

  it('rejects when the machine holds no backup key, still freeing what it holds', async () => {
    const fake = restoreMachine({ keyless: true });

    await expect(withBackupKey(fake.machine, async () => await Promise.resolve(1))).rejects.toThrow(
      'no backup key',
    );
    expect(fake.keysFree).toHaveBeenCalledExactlyOnceWith();
  });
});

describe(importSessions, () => {
  beforeEach(() => {
    vi.mocked(loadCrypto)
      .mockReset()
      .mockResolvedValue(CRYPTO as never);
  });

  it('decrypts every session and imports the rest, naming each its id', async () => {
    const fake = restoreMachine();
    const rooms = new Map([
      [
        '!a:x',
        new Map([
          ['s1', session('one')],
          ['s2', session('bad')],
          ['s3', session('junk')],
        ]),
      ],
      ['!b:x', new Map([['s4', session('four')]])],
    ]);
    const progress = vi.fn();

    const result = await withBackupKey(
      fake.machine,
      async (backup) => await importSessions({ machine: fake.machine, backup }, rooms, progress),
    );
    const [batch, , version] = fake.imported.mock.calls[0] as [
      Map<{ value: string }, Map<string, unknown>>,
      unknown,
      string,
    ];

    expect(result).toStrictEqual({
      imported: 2,
      failed: 2,
      processed: 4,
      sessions: new Map([
        ['!a:x', new Set(['s1'])],
        ['!b:x', new Set(['s4'])],
      ]),
    });
    expect([...batch].map(([room, opened]) => [room.value, [...opened]])).toStrictEqual([
      ['!a:x', [['s1', { session_key: 'key-one', session_id: 's1' }]]],
      ['!b:x', [['s4', { session_key: 'key-four', session_id: 's4' }]]],
    ]);
    expect(version).toBe(VERSION);
    expect(progress.mock.calls).toStrictEqual([[1], [2]]);
  });
});
