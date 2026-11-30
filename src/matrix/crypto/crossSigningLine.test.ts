/**
 * Tests for the status line of each cross-signing state (WFE-384).
 */
import { describe, expect, it } from 'vitest';

import { crossSigningLine } from './crossSigningLine';

const SUBJECT = { handle: 'lain@wired.example', accountUrl: 'https://wired.example/account' };

describe(crossSigningLine, () => {
  it('says nothing while the state is unknown', () => {
    expect(crossSigningLine('unknown', SUBJECT)).toBeNull();
  });

  it('says that cross-signing is ready', () => {
    expect(crossSigningLine('ready', SUBJECT)).toStrictEqual({
      level: 'info',
      text: 'Cross-signing is ready for @lain@wired.example',
    });
  });

  it('says that this device must be verified', () => {
    expect(crossSigningLine('needsVerification', SUBJECT)?.level).toBe('warn');
    expect(crossSigningLine('needsVerification', SUBJECT)?.text).toContain('verify this device');
  });

  it('says that the reset must be approved, with the account page', () => {
    expect(crossSigningLine('resetRequired', SUBJECT)).toStrictEqual({
      level: 'warn',
      text: 'The server already has cross-signing keys for @lain@wired.example; replacing them must be approved on your account page: https://wired.example/account',
    });
  });

  it('says that the setup failed', () => {
    expect(crossSigningLine('error', SUBJECT)).toStrictEqual({
      level: 'warn',
      text: 'Cross-signing could not be set up for @lain@wired.example',
    });
  });
});
