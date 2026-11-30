/**
 * Tests reading the answers of the key-backup version endpoints: a usable
 * version, one with another algorithm, damaged text, and the created version id.
 */
import { describe, expect, it } from 'vitest';

import {
  BACKUP_ALGORITHM,
  readBackupCount,
  readBackupInfo,
  readCreatedVersion,
} from './backupInfo';

/** A 200 answer with {@link body}. */
function answer(body: string): { status: number; body: string } {
  return { status: 200, body };
}

describe(readBackupInfo, () => {
  it('reads the version and its public key', () => {
    const body = JSON.stringify({
      version: '3',
      algorithm: BACKUP_ALGORITHM,
      auth_data: { public_key: 'pub' },
    });

    expect(readBackupInfo(answer(body))).toStrictEqual({ version: '3', publicKey: 'pub' });
  });

  it('refuses another algorithm', () => {
    const body = JSON.stringify({ version: '3', algorithm: 'x', auth_data: { public_key: 'p' } });

    expect(readBackupInfo(answer(body))).toBeNull();
  });

  it('refuses text that is not JSON', () => {
    expect(readBackupInfo(answer('nope'))).toBeNull();
  });
});

describe(readCreatedVersion, () => {
  it('reads the new version id', () => {
    expect(readCreatedVersion(answer('{"version":"4"}'))).toBe('4');
  });

  it('refuses an answer without one', () => {
    expect(readCreatedVersion(answer('{}'))).toBeNull();
  });
});

describe(readBackupCount, () => {
  it('reads the number of keys', () => {
    expect(readBackupCount(answer('{"count":42,"etag":"1"}'))).toBe(42);
  });

  it('is null when the answer has no count', () => {
    expect(readBackupCount(answer('{"etag":"1"}'))).toBeNull();
  });
});
