/**
 * Tests for /connect on an instance that serves Matrix (decision 20): the
 * login detects the `matrix` capability and asks for the Matrix API scope and
 * a device scope with a fresh device id, remembering both in the pending
 * login; an instance without Matrix gets only the base scopes.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { command } from './connect';
import { readPendingLogin } from '../../accounts/pendingLogin';
import { OAUTH_SCOPES } from '../../api/oauth';
import { fakeCommandContext } from '../../test/commandContext';
import { server } from '../../test/server';
import type { CommandContext } from '../types';

const ORIGIN = 'https://wired.example';

/** Answers registration and, when {@link matrix}, Matrix discovery on {@link ORIGIN}. */
function mockInstance(matrix: boolean): void {
  server.use(
    http.post(`${ORIGIN}/api/v1/apps`, () =>
      HttpResponse.json({ client_id: 'cid-1', client_secret: 'csecret-1' }),
    ),
    http.get(`${ORIGIN}/.well-known/matrix/client`, () =>
      matrix
        ? HttpResponse.json({ 'm.homeserver': { base_url: ORIGIN } })
        : new HttpResponse(null, { status: 404 }),
    ),
    http.get(`${ORIGIN}/_matrix/client/versions`, () =>
      HttpResponse.json({ versions: ['v1.10', 'v1.11'] }),
    ),
  );
}

/** Runs /connect and returns the scope it asked for and the context it ran in. */
async function connect(): Promise<{
  readonly scope: string | null;
  readonly context: CommandContext;
}> {
  const navigate = vi.fn<CommandContext['navigate']>();
  const context = fakeCommandContext({ navigate });
  await command.run('', context);
  const target = navigate.mock.calls[0]?.[0] ?? '';
  return { scope: new URL(target).searchParams.get('scope'), context };
}

describe('/connect with Matrix', () => {
  it('asks for the Matrix scopes when the instance has the matrix capability', async () => {
    mockInstance(true);

    const { scope, context } = await connect();

    const pending = readPendingLogin(context.stores.login, context.now().getTime());
    const deviceId = pending?.matrix?.deviceId ?? '';

    expect(pending?.matrix?.baseUrl).toBe(ORIGIN);
    expect(deviceId).toMatch(/^[A-Z0-9]{10}$/);
    expect(scope).toBe(
      `${OAUTH_SCOPES} urn:matrix:client:api:* urn:matrix:client:device:${deviceId}`,
    );
  });

  it('asks for the base scopes only when the instance has no Matrix', async () => {
    mockInstance(false);

    const { scope, context } = await connect();

    expect(scope).toBe(OAUTH_SCOPES);
    expect(readPendingLogin(context.stores.login, context.now().getTime())?.matrix).toBeNull();
  });
});
