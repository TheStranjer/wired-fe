/**
 * Tests for the approval of WiredFE's own request (WFE-407): the JSON verdict
 * under the account's token, the redirect followed, every failure one line.
 */
import { describe, expect, it, vi } from 'vitest';

import { approveOwn } from './approveOwn';
import { mockAuthorize } from '../../test/authorizeServer';

const ORIGIN = 'https://wired.example';
const API = 'urn:matrix:client:api:*';
const DEVICE = 'urn:matrix:client:device:ABC1234567';

describe(approveOwn, () => {
  const session = { origin: ORIGIN, token: 'seeded-token' };
  const query = {
    client_id: 'own-app',
    redirect_uri: `${window.location.origin}/`,
    scope: `read ${API} ${DEVICE}`,
    state: 's1',
    code_challenge: 'ch',
    code_challenge_method: 'S256',
  };

  it('approves under the account’s token and sends the browser to the redirect', async () => {
    const seen = mockAuthorize(
      { decision: { body: { redirect_uri: `${window.location.origin}/?code=c&state=s1` } } },
      ORIGIN,
    );
    const navigate = vi.fn();

    const failure = await approveOwn(session, query, navigate);

    expect(failure).toBeNull();
    expect(seen.auth).toBe('Bearer seeded-token');
    expect(seen.body).toStrictEqual({ ...query, approve: true });
    expect(navigate).toHaveBeenCalledExactlyOnceWith(`${window.location.origin}/?code=c&state=s1`);
  });

  it('says why when the instance refuses', async () => {
    mockAuthorize({ decision: { status: 403, body: { error: 'invalid_scope' } } }, ORIGIN);
    const navigate = vi.fn();

    const failure = await approveOwn(session, query, navigate);

    expect(failure).toMatch(/^Matrix was not enabled\. Could not authorize/u);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('refuses a redirect that is not safe to follow', async () => {
    mockAuthorize({ decision: { body: { redirect_uri: 'javascript:alert(1)' } } }, ORIGIN);
    const navigate = vi.fn();

    const failure = await approveOwn(session, query, navigate);

    expect(failure).toMatch(/not safe to follow/u);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('refuses an answer with a code and no redirect', async () => {
    mockAuthorize({ decision: { body: { code: 'abc' } } }, ORIGIN);
    const navigate = vi.fn();

    const failure = await approveOwn(session, query, navigate);

    expect(failure).toMatch(/sent no address/u);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('falls back to this page’s redirect URI and leaves out empty parts', async () => {
    const seen = mockAuthorize(
      { decision: { body: { redirect_uri: `${window.location.origin}/?code=c` } } },
      ORIGIN,
    );

    await approveOwn(session, { client_id: 'own-app', scope: 'read' }, vi.fn());

    expect(seen.body).toStrictEqual({
      client_id: 'own-app',
      redirect_uri: `${window.location.origin}/`,
      scope: 'read',
      approve: true,
    });
  });
});
