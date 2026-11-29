/** Tests for the status line of a machine: one translated line per state it settles in. */
import { describe, expect, it } from 'vitest';

import { machineLine } from './machineLine';

describe(machineLine, () => {
  it('says encryption is on when the machine opens', () => {
    expect(machineLine('open', 'lain@wired.example')).toStrictEqual({
      level: 'info',
      text: 'Encryption is on for @lain@wired.example',
    });
  });

  it('says encryption is active in another tab when it holds the lock', () => {
    expect(machineLine('lockedElsewhere', 'lain@wired.example')).toStrictEqual({
      level: 'warn',
      text: 'Encryption is active in another tab',
    });
  });

  it('says encryption could not start when the machine fails', () => {
    expect(machineLine('failed', 'lain@wired.example')).toStrictEqual({
      level: 'warn',
      text: 'Encryption could not start for @lain@wired.example',
    });
  });
});
