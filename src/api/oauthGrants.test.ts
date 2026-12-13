/**
 * Tests for token revocation over the shared MSW server: its method, path and
 * JSON body, and the `{}` answer. The password and app token grants are tested
 * in oauth.password.test.ts and oauth.appToken.test.ts.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import type { AppCredentials, Token } from './oauth';
import { OAUTH_SCOPES } from './oauth';
import { revokeToken } from './oauthGrants';
import { ok } from '../lib/result';
import { server } from '../test/server';

const ORIGIN = 'https://wired.example';

const APP: AppCredentials = { client_id: 'client-abc', client_secret: 'secret-xyz' };

const TOKEN: Token = {
  access_token: 'token-1',
  token_type: 'Bearer',
  scope: OAUTH_SCOPES,
  refresh_token: 'refresh-1',
  expires_in: 3600,
};

describe(revokeToken, () => {
  it('posts the token and accepts an empty object answer as null', async () => {
    server.use(
      http.post(`${ORIGIN}/oauth/revoke`, async ({ request }) => {
        expect(request.method).toBe('POST');

        const payload: unknown = await request.json();

        expect(payload).toStrictEqual({
          client_id: APP.client_id,
          client_secret: APP.client_secret,
          token: TOKEN.access_token,
        });

        return HttpResponse.json({});
      }),
    );

    const result = await revokeToken(ORIGIN, { app: APP, token: TOKEN.access_token });

    expect(result).toStrictEqual(ok(null));
  });
});
