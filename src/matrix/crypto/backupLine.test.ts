/**
 * Tests for the key-backup status lines (WFE-397): a backup whose key is
 * missing and a failed setup warn; the other states say nothing.
 */
import { describe, expect, it } from 'vitest';

import { backupLine } from './backupLine';

describe(backupLine, () => {
  it('warns that the key of the server backup is missing', () => {
    expect(backupLine('missingKey', 'lain@wired.example')).toStrictEqual({
      level: 'warn',
      text: '@lain@wired.example has a key backup whose key is not in your secret storage, so this device leaves it off',
    });
  });

  it('warns that the setup failed', () => {
    expect(backupLine('error', 'lain@wired.example')).toStrictEqual({
      level: 'warn',
      text: 'Key backup could not be set up for @lain@wired.example',
    });
  });

  it.each(['off', 'enabled'] as const)('says nothing for %s', (status) => {
    expect(backupLine(status, 'lain@wired.example')).toBeNull();
  });
});
