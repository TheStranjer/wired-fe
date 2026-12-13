/**
 * Tests for `/admin` (decision 29): who is refused, when the role is asked for
 * again (MSW) and what is stored and announced, the second sign-in an admin
 * without the admin scopes is sent to, and the backends that lack it.
 */
import { HttpResponse, http } from 'msw';
import { type Mock, describe, expect, it, vi } from 'vitest';

import { command } from './admin';
import type { StoredAccount } from '../../accounts/accountStore';
import { ADMIN_SCOPES } from '../../api/oauth';
import { type Capabilities, withoutFeature } from '../../capabilities/capabilities';
import { WIRED_CAPABILITIES } from '../../capabilities/testCapabilities';
import { initialAppState } from '../../state/appState';
import { appReducer } from '../../state/reducer';
import { fakeCommandContext } from '../../test/commandContext';
import { server } from '../../test/server';
import { availableCommands } from '../available';
import { buildRegistry } from '../registry';
import type { CommandContext } from '../types';

const ORIGIN = 'https://wired.example';
const SCOPES = ['read', 'write', 'follow', 'push', 'admin:read', 'admin:write'];
const READY = 'You have admin access on this server.';
const REFUSED = { ok: false, message: "@lain@wired.example isn't an admin on this server." };

/** A context signed in as lain, whose stored record also carries {@link record}. */
function signedIn(record: Partial<Pick<StoredAccount, 'isAdmin' | 'scopes'>>): {
  readonly context: CommandContext;
  readonly navigate: Mock<CommandContext['navigate']>;
  readonly key: string;
} {
  const navigate: Mock<CommandContext['navigate']> = vi.fn();
  const context = fakeCommandContext({ navigate });
  const added = context.stores.accounts.add({
    origin: ORIGIN,
    accountId: '1',
    handle: 'lain@wired.example',
    token: 'token-1',
    refreshToken: null,
    expiresAt: null,
    ...record,
  });
  const state = appReducer(initialAppState(), {
    type: 'accounts',
    accounts: context.stores.accounts.list(),
    activeKey: added.key,
  });
  return { context: { ...context, state }, navigate, key: added.key };
}

/** Answers `verify_credentials` with that role block (none when omitted); counts the requests. */
function serveRole(pleroma?: { readonly is_admin: boolean }): { readonly requests: () => number } {
  let count = 0;
  server.use(
    http.get(`${ORIGIN}/api/v1/accounts/verify_credentials`, () => {
      count += 1;
      return HttpResponse.json({
        id: '1',
        username: 'lain',
        acct: 'lain',
        display_name: 'Lain',
        created_at: '2024-03-01T00:00:00.000Z',
        note: '',
        url: `${ORIGIN}/users/lain`,
        avatar: `${ORIGIN}/avi.png`,
        header: `${ORIGIN}/banner.png`,
        followers_count: 0,
        following_count: 0,
        statuses_count: 0,
        ...(pleroma === undefined ? {} : { pleroma }),
      });
    }),
  );
  return { requests: () => count };
}

/** Whether the real `/admin` exists for a signed-in account on a backend with {@link capabilities}. */
function shown(capabilities: Capabilities): boolean {
  const built = buildRegistry([command]);
  if (!built.ok) {
    throw new Error(built.error);
  }
  return availableCommands(built.value, { signedIn: true, capabilities }).byName.has('admin');
}

describe('/admin', () => {
  it('refuses when nobody is signed in', async () => {
    const outcome = await command.run('', fakeCommandContext());

    expect(outcome).toStrictEqual({ ok: false, message: 'Not logged in. Type /connect' });
  });

  it('is ready at once for a known admin with the admin scopes', async () => {
    const role = serveRole({ is_admin: true });
    const { context, navigate } = signedIn({ isAdmin: true, scopes: SCOPES });

    const outcome = await command.run('', context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(context.print).toHaveBeenCalledWith(READY);
    expect(role.requests()).toBe(0);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('asks the server when the role is unknown, then stores and announces it', async () => {
    const role = serveRole({ is_admin: true });
    const { context, key } = signedIn({ scopes: SCOPES });

    const outcome = await command.run('', context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(role.requests()).toBe(1);
    expect(context.stores.accounts.get(key)).toMatchObject({ isAdmin: true, isModerator: false });
    expect(context.dispatch).toHaveBeenCalledWith({
      type: 'accounts',
      accounts: context.stores.accounts.list(),
      activeKey: key,
    });
  });

  it('refuses a user the server says is no admin', async () => {
    serveRole({ is_admin: false });
    const { context, navigate, key } = signedIn({});

    const outcome = await command.run('', context);

    expect(outcome).toStrictEqual(REFUSED);
    expect(context.stores.accounts.get(key)).toMatchObject({ isAdmin: false });
    expect(navigate).not.toHaveBeenCalled();
  });

  it('refuses an account whose answer names no role', async () => {
    serveRole();
    const { context } = signedIn({});

    const outcome = await command.run('', context);

    expect(outcome).toStrictEqual(REFUSED);
  });

  it('lets someone made an admin since the last check through', async () => {
    serveRole({ is_admin: true });
    const { context } = signedIn({ isAdmin: false, scopes: SCOPES });

    const outcome = await command.run('', context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(context.print).toHaveBeenCalledWith(READY);
  });

  it('says why the role could not be checked', async () => {
    server.use(
      http.get(`${ORIGIN}/api/v1/accounts/verify_credentials`, () =>
        HttpResponse.json({ error: 'boom' }, { status: 500 }),
      ),
    );
    const { context } = signedIn({});

    const outcome = await command.run('', context);

    expect(outcome).toStrictEqual({
      ok: false,
      message: "Couldn't check whether you are an admin: HTTP 500: boom",
    });
  });

  it('signs an admin without the admin scopes in again, asking for them', async () => {
    const bodies: unknown[] = [];
    server.use(
      http.post(`${ORIGIN}/api/v1/apps`, async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json({ client_id: 'cid', client_secret: 'csecret' });
      }),
    );
    const { context, navigate } = signedIn({ isAdmin: true, scopes: ['read', 'write'] });

    const outcome = await command.run('', context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(context.print).toHaveBeenCalledWith(
      `Signing in again on ${ORIGIN} to ask for admin access…`,
    );
    expect(bodies).toStrictEqual([expect.objectContaining({ scopes: ADMIN_SCOPES })]);
    expect(navigate).toHaveBeenCalledWith(expect.stringContaining('admin%3Aread'));
  });

  it('says why the admin sign-in could not start', async () => {
    server.use(
      http.post(`${ORIGIN}/api/v1/apps`, () => HttpResponse.json({ error: 'no' }, { status: 422 })),
    );
    const { context, navigate } = signedIn({ isAdmin: true });

    const outcome = await command.run('', context);

    expect(outcome).toStrictEqual({
      ok: false,
      message: "Couldn't start the admin sign-in: HTTP 422: no",
    });
    expect(navigate).not.toHaveBeenCalled();
  });

  it('exists only where the server has Connected settings', () => {
    expect(shown(WIRED_CAPABILITIES)).toBe(true);
    expect(shown(withoutFeature(WIRED_CAPABILITIES, 'connectedSettings'))).toBe(false);
    expect(command.usage).toBe('/admin');
    expect(command.summary).toBe('Administer Connected on this server (admins only)');
  });
});
