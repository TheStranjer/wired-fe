/** Tests the account-management address. */
import { describe, expect, it } from 'vitest';

import { accountPageUrl } from './accountPage';

describe(accountPageUrl, () => {
  it('is /account on the instance origin', () => {
    expect(accountPageUrl('https://wired.example')).toBe('https://wired.example/account');
  });
});
