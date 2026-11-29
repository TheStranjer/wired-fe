/**
 * Tests for `/matrix enable` (decision 20): the command needs the `matrix`
 * capability, so the registry hides it from an account without it and says
 * why; on an account with it, it runs the login again for the active account
 * with the Matrix scopes and a fresh device id, and refuses everything else
 * (no account, no Matrix, a bad argument, a refused registration).
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { command } from './matrix';
import type { StoredAccount } from '../../accounts/accountStore';
import { readPendingLogin } from '../../accounts/pendingLogin';
import { OAUTH_SCOPES } from '../../api/oauth';
import {
  type Capabilities,
  DEFAULT_POLL_LIMITS,
  NO_ANONYMOUS_READS,
} from '../../capabilities/capabilities';
import { isRecord } from '../../lib/guards';
import { initialAppState } from '../../state/appState';
import { appReducer } from '../../state/reducer';
import { fakeCommandContext } from '../../test/commandContext';
import { server } from '../../test/server';
import { availableCommands, unavailableRefusal } from '../available';
import type { CommandContext } from '../types';

const ORIGIN = 'https://wired.example';

const LAIN: StoredAccount = {
  key: `${ORIGIN}#1`,
  origin: ORIGIN,
  accountId: '1',
  handle: 'lain@wired.example',
  token: 'token',
  refreshToken: null,
  expiresAt: null,
  matrix: null,
};

/** The capabilities of an instance, with or without Matrix. */
function capsWith(matrix: boolean): Capabilities {
  return {
    backend: 'wired',
    maxCharacters: 5000,
    maxMediaAttachments: 4,
    pollLimits: DEFAULT_POLL_LIMITS,
    features: new Set(),
    anonymousReads: NO_ANONYMOUS_READS,
    matrix: matrix ? { baseUrl: ORIGIN, versions: ['v1.11'], unstableFeatures: {} } : null,
  };
}

/** A context signed in as lain (when asked) on an instance with or without Matrix. */
function contextFor(options: {
  readonly signedIn: boolean;
  readonly matrix: boolean;
}): CommandContext {
  const base = initialAppState();
  const signedIn = options.signedIn
    ? appReducer(base, { type: 'accounts', accounts: [LAIN], activeKey: LAIN.key })
    : base;
  const state = appReducer(signedIn, {
    type: 'profile',
    profile: { origin: ORIGIN, title: 'Wired', capabilities: capsWith(options.matrix) },
  });
  return fakeCommandContext({ state, windows: state.windows });
}

/** Answers app registration, handing the scopes it was asked for to {@link scopes}. */
function mockRegistration(scopes: string[]): void {
  server.use(
    http.post(`${ORIGIN}/api/v1/apps`, async ({ request }) => {
      const body: unknown = await request.json();
      scopes.push(isRecord(body) ? String(body['scopes']) : '');
      return HttpResponse.json({ client_id: 'cid-1', client_secret: 'csecret-1' });
    }),
  );
}

describe('/matrix registry entry', () => {
  it('requires the matrix capability', () => {
    expect(command.requires).toBe('matrix');
  });

  it('describes itself for /help', () => {
    expect(command.usage).toBe('/matrix enable');
    expect(command.summary).toBe('Matrix sign-in: enable Matrix for the active account');
  });

  it('is offered only to an account whose instance has Matrix', () => {
    const registry = { commands: [command], byName: new Map() };
    const names = (matrix: boolean): readonly string[] =>
      availableCommands(registry, { signedIn: true, capabilities: capsWith(matrix) }).commands.map(
        (shown) => shown.name,
      );

    expect(names(true)).toStrictEqual(['matrix']);
    expect(names(false)).toStrictEqual([]);
  });

  it('is refused with the reason when typed for an account without Matrix', () => {
    const context = contextFor({ signedIn: true, matrix: false });
    const hidden = availableCommands(
      { commands: [command], byName: new Map() },
      { signedIn: true, capabilities: capsWith(false) },
    );

    expect(unavailableRefusal({ ...context, registry: hidden }, 'matrix')).toBe(
      "@lain@wired.example's server (Wired) doesn't offer Matrix",
    );
  });
});

describe('/matrix enable', () => {
  it('signs the active account in again at the authorize page with the Matrix scopes', async () => {
    mockRegistration([]);
    const context = contextFor({ signedIn: true, matrix: true });

    const outcome = await command.run('enable', context);
    const url = new URL(vi.mocked(context.navigate).mock.calls[0]?.[0] ?? '');

    expect(outcome).toStrictEqual({ ok: true });
    expect(context.print).toHaveBeenCalledWith(`Opening ${ORIGIN} to sign in again with Matrix…`);
    expect(`${url.origin}${url.pathname}`).toBe(`${ORIGIN}/oauth/authorize`);
    expect(url.searchParams.get('scope')).toMatch(
      new RegExp(
        `^${OAUTH_SCOPES} urn:matrix:client:api:\\* urn:matrix:client:device:[A-Z0-9]{10}$`,
        'u',
      ),
    );
  });

  it('registers and remembers the same scopes with a fresh device id', async () => {
    const registered: string[] = [];
    mockRegistration(registered);
    const context = contextFor({ signedIn: true, matrix: true });

    await command.run('enable', context);
    const url = new URL(vi.mocked(context.navigate).mock.calls[0]?.[0] ?? '');
    const scope = url.searchParams.get('scope') ?? '';
    const pending = readPendingLogin(context.stores.login, context.now().getTime());

    expect(registered).toStrictEqual([scope]);
    expect(pending?.matrix?.baseUrl).toBe(ORIGIN);
    expect(scope.endsWith(pending?.matrix?.deviceId ?? '?')).toBe(true);
  });

  it('refuses when nobody is signed in', async () => {
    const outcome = await command.run('enable', contextFor({ signedIn: false, matrix: true }));

    expect(outcome).toStrictEqual({ ok: false, message: 'Not logged in. Type /connect' });
  });

  it('refuses an account whose instance has no Matrix, sending nothing', async () => {
    const context = contextFor({ signedIn: true, matrix: false });

    const outcome = await command.run('enable', context);

    expect(outcome).toStrictEqual({
      ok: false,
      message: "@lain@wired.example's server (Wired) doesn't offer Matrix",
    });
    expect(context.navigate).not.toHaveBeenCalled();
  });

  it.each(['', 'disable', 'enable now'])('refuses the argument %j with the usage', async (args) => {
    const context = contextFor({ signedIn: true, matrix: true });

    const outcome = await command.run(args, context);

    expect(outcome).toStrictEqual({ ok: false, message: 'Usage: /matrix enable' });
    expect(context.navigate).not.toHaveBeenCalled();
  });

  it('reports a refused registration without navigating', async () => {
    server.use(
      http.post(`${ORIGIN}/api/v1/apps`, () =>
        HttpResponse.json({ error: 'Registration refused' }, { status: 422 }),
      ),
    );
    const context = contextFor({ signedIn: true, matrix: true });

    const outcome = await command.run('enable', context);

    expect(outcome).toStrictEqual({
      ok: false,
      message: 'Could not start login: HTTP 422: Registration refused',
    });
    expect(context.navigate).not.toHaveBeenCalled();
  });
});
