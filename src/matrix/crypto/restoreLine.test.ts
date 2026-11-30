/**
 * Tests for the status lines of a key restore (WFE-398): the progress, the
 * final count with and without keys that did not decrypt, and the failure.
 */
import { describe, expect, it } from 'vitest';

import { restoreLine } from './restoreLine';

describe(restoreLine, () => {
  it('shows the progress', () => {
    expect(
      restoreLine({ kind: 'progress', done: 120, total: 480 }, 'lain@wired.example'),
    ).toStrictEqual({
      level: 'info',
      text: 'Restoring keys: 120 / 480',
    });
  });

  it('shows the final count', () => {
    expect(
      restoreLine({ kind: 'done', imported: 480, failed: 0 }, 'lain@wired.example'),
    ).toStrictEqual({
      level: 'info',
      text: 'Restored 480 room keys for @lain@wired.example',
    });
  });

  it('says how many keys did not decrypt', () => {
    expect(
      restoreLine({ kind: 'done', imported: 1, failed: 2 }, 'lain@wired.example'),
    ).toStrictEqual({
      level: 'warn',
      text: 'Restored 1 room key for @lain@wired.example; 2 keys could not be decrypted',
    });
  });

  it('says in one line that the restore failed', () => {
    expect(restoreLine({ kind: 'failed' }, 'lain@wired.example')).toStrictEqual({
      level: 'warn',
      text: 'Room keys could not be restored for @lain@wired.example',
    });
  });
});
