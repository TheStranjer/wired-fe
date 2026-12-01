/**
 * Tests for WiredFE's own request when the signed-in account lacks Matrix
 * (WFE-407): `/matrix enable` on a same-origin build lands in the authorization
 * overlay with WiredFE's own app and a pending login that asks for Matrix; the
 * overlay approves it with the account's token and follows the redirect. A
 * plain own request still just ends, and a refusal is one status line.
 */
import { render, screen, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { navigateTo } from './navigate';
import { Root } from './Root';
import { appStores } from './stores';
import { readPendingLogin, savePendingLogin } from '../accounts/pendingLogin';
import { AppStateProvider } from '../state/StateContext';
import { mockAuthorize } from '../test/authorizeServer';
import { matrixAbsent } from '../test/matrixAbsent';
import { server } from '../test/server';

/** Leaving the page is the one thing these tests only watch. */
vi.mock(import('./navigate'), () => ({ navigateTo: vi.fn() }));

/** Reading an instance is tested beside its module; here it simply fails. */
vi.mock(import('../capabilities/detect'), async (importOriginal) => ({
  ...(await importOriginal()),
  detectInstance: vi
    .fn()
    .mockResolvedValue({ ok: false, error: { kind: 'network', message: 'offline' } }),
}));

/** The origin the page is on; a same-origin build authorizes here. */
const PAGE = window.location.origin;

/** WiredFE's own redirect URI, as `/connect` registered it. */
const OWN_REDIRECT = `${PAGE}/`;

/** The Matrix scopes `/matrix enable` asks for. */
const MATRIX_SCOPES = 'urn:matrix:client:api:* urn:matrix:client:device:ABC1234567';

/** The request `/connect` makes: WiredFE's own app and the pending login's state. */
const OWN_REQUEST = `client_id=own-app&redirect_uri=${encodeURIComponent(OWN_REDIRECT)}&response_type=code&scope=${encodeURIComponent(`read write ${MATRIX_SCOPES}`)}&state=pending-1`;

/** Render the shell at {@link url}. */
function open(url: string): void {
  window.history.replaceState(null, '', url);
  render(
    <AppStateProvider>
      <Root />
    </AppStateProvider>,
  );
}

/** What `/matrix enable` leaves behind: the cached own app, a pending login and a signed-in account without Matrix. */
function beginEnable(matrix: boolean): void {
  const { accounts, apps, login } = appStores();
  apps.set(`${PAGE} ${OWN_REDIRECT}`, { client_id: 'own-app', client_secret: 'own-secret' });
  savePendingLogin(login, {
    origin: PAGE,
    state: 'pending-1',
    redirectUri: OWN_REDIRECT,
    createdAt: new Date().getTime(),
    matrix: matrix ? { baseUrl: PAGE, deviceId: 'ABC1234567' } : null,
  });
  accounts.add({
    origin: PAGE,
    accountId: '1',
    handle: 'lain@localhost',
    token: 'seeded-token',
    refreshToken: null,
    expiresAt: null,
    matrix: null,
  });
}

describe('WiredFE’s own request asking for Matrix', () => {
  beforeEach(() => {
    matrixAbsent();
    server.use(http.get(`${PAGE}/api/*`, () => HttpResponse.json([])));
  });

  afterEach(() => {
    const { accounts, apps, login } = appStores();
    for (const account of accounts.list()) {
      accounts.remove(account.key);
    }
    apps.remove(`${PAGE} ${OWN_REDIRECT}`);
    login.remove('pending');
    vi.mocked(navigateTo).mockClear();
    window.history.replaceState(null, '', '/');
  });

  it('approves with the account’s token and follows the returned redirect', async () => {
    beginEnable(true);
    const seen = mockAuthorize(
      { decision: { body: { redirect_uri: `${PAGE}/?code=abc&state=pending-1` } } },
      PAGE,
    );
    open(`/oauth/authorize?${OWN_REQUEST}`);

    await waitFor(() => {
      expect(navigateTo).toHaveBeenCalledExactlyOnceWith(`${PAGE}/?code=abc&state=pending-1`);
    });

    expect(seen.auth).toBe('Bearer seeded-token');
    expect(seen.body).toMatchObject({
      client_id: 'own-app',
      scope: `read write ${MATRIX_SCOPES}`,
      state: 'pending-1',
      approve: true,
    });
    expect(readPendingLogin(appStores().login, new Date().getTime())).not.toBeNull();
  });

  it('spends the pending login and closes when the approval fails', async () => {
    beginEnable(true);
    mockAuthorize({ decision: { status: 403, body: { error: 'invalid_scope' } } }, PAGE);
    open(`/oauth/authorize?${OWN_REQUEST}`);

    await waitFor(() => {
      expect(readPendingLogin(appStores().login, new Date().getTime())).toBeNull();
    });
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    expect(navigateTo).not.toHaveBeenCalled();
    expect(window.location.hash).toBe('');
  });

  it('keeps the plain own login when nothing new is asked for', async () => {
    beginEnable(false);
    const seen = mockAuthorize({}, PAGE);
    open(
      `/oauth/authorize?client_id=own-app&redirect_uri=${encodeURIComponent(OWN_REDIRECT)}&scope=read&state=pending-1`,
    );
    await screen.findByText('Present day. Present time.');

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    expect(seen.body).toBeNull();
    expect(navigateTo).not.toHaveBeenCalled();
  });
});
