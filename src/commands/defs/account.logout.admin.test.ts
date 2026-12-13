/**
 * Tests for `/account logout` of an account signed in with the admin scopes
 * (decision 29): its token is revoked with the app registered for them.
 */
import { describe, expect, it } from 'vitest';

import { command } from './account';
import { ADMIN_SCOPES } from '../../api/oauth';
import { LAIN, ORIGIN, serveRevoke, signedIn } from '../../test/accountWindows';

describe('/account logout', () => {
  it('revokes an admin token with the admin app', async () => {
    const bodies = serveRevoke();
    const context = signedIn([LAIN]);
    context.stores.apps.set(`${ORIGIN} ${ORIGIN}/ ${ADMIN_SCOPES}`, {
      client_id: 'admin-cid',
      client_secret: 'admin-csecret',
    });
    context.stores.accounts.add({
      origin: ORIGIN,
      accountId: '1',
      handle: LAIN,
      token: 'admin-token',
      refreshToken: null,
      expiresAt: null,
      scopes: ADMIN_SCOPES.split(' '),
    });

    const outcome = await command.run('logout', context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(bodies).toStrictEqual([
      { client_id: 'admin-cid', client_secret: 'admin-csecret', token: 'admin-token' },
    ]);
  });
});
