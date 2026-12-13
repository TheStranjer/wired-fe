/**
 * Tests for the sign-in with other scopes: startAdminLogin registers with the
 * admin scopes and navigates to the authorize page, and startLogin passes the
 * scopes it is given on.
 */
import { HttpResponse, http } from 'msw';
import { type Mock, describe, expect, it, vi } from 'vitest';

import { startAdminLogin, startLogin } from './connectLogin';
import type { CommandContext } from './types';
import { ADMIN_SCOPES } from '../api/oauth';
import { fakeCommandContext } from '../test/commandContext';
import { server } from '../test/server';

const ORIGIN = 'https://wired.example';

/** A context whose navigate records its calls. */
function stubContext(): {
  readonly context: CommandContext;
  readonly navigate: Mock<CommandContext['navigate']>;
} {
  const navigate: Mock<CommandContext['navigate']> = vi.fn();
  return { context: fakeCommandContext({ navigate }), navigate };
}

/** Answers registration with one client; the returned list collects each body sent. */
function mockRegistration(): unknown[] {
  const bodies: unknown[] = [];
  server.use(
    http.post(`${ORIGIN}/api/v1/apps`, async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json({ client_id: 'cid-1', client_secret: 'csecret-1' });
    }),
  );
  return bodies;
}

describe(startAdminLogin, () => {
  it('registers with the admin scopes and navigates to an authorize URL asking for them', async () => {
    const bodies = mockRegistration();
    const { context, navigate } = stubContext();

    const started = await startAdminLogin(context, ORIGIN);
    const url = navigate.mock.calls[0]?.[0];

    expect(started).toStrictEqual({ ok: true, value: { origin: ORIGIN, url } });
    expect(bodies).toStrictEqual([expect.objectContaining({ scopes: ADMIN_SCOPES })]);
    expect(url).toContain('admin%3Aread');
  });

  it('returns a refused registration without navigating', async () => {
    server.use(
      http.post(`${ORIGIN}/api/v1/apps`, () =>
        HttpResponse.json({ error: 'Registration refused' }, { status: 422 }),
      ),
    );
    const { context, navigate } = stubContext();

    const started = await startAdminLogin(context, ORIGIN);

    expect(started).toStrictEqual({
      ok: false,
      error: { kind: 'http', status: 422, message: 'Registration refused' },
    });
    expect(navigate).not.toHaveBeenCalled();
  });
});

describe(startLogin, () => {
  it('asks for the scopes it is given', async () => {
    const bodies = mockRegistration();
    const { context } = stubContext();

    await startLogin(context, ORIGIN, ADMIN_SCOPES);

    expect(bodies).toStrictEqual([expect.objectContaining({ scopes: ADMIN_SCOPES })]);
  });
});
