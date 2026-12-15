/**
 * Tests for the sign-in again an authorization request can ask for (WFE-518):
 * an app that wants admin scopes the stored account does not hold gets the
 * password form with the reason, the sign-in goes through the admin-scoped
 * app and token, and the request then resumes as the new token.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { navigateTo } from './navigate';
import { Root } from './Root';
import { appStores } from './stores';
import { WIDER_LOGIN_SCOPES as ADMIN_SCOPES } from '../accounts/accountRole';
import { AppStateProvider } from '../state/StateContext';
import { INFO, mockAuthorize } from '../test/authorizeServer';
import { mockRegistration } from '../test/registrationServer';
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

const PAGE = window.location.origin;

/** A droid-like request for the admin scopes. */
const REQUEST = `client_id=client-1&redirect_uri=https%3A%2F%2Fcool.example%2Fcb&response_type=code&scope=${encodeURIComponent(ADMIN_SCOPES)}&state=xyz`;

/** The app info that goes with {@link REQUEST}. */
const WIDE_INFO = { ...INFO, scopes: ADMIN_SCOPES.split(' ') };

/** Sign lain in as an earlier session did, with the usual scopes. */
function signIn(): void {
  appStores().accounts.add({
    origin: PAGE,
    accountId: '109',
    handle: 'lain@wired.example',
    token: 'seeded-token',
    refreshToken: null,
    expiresAt: null,
  });
}

describe('the app authorization that needs wider scopes', () => {
  beforeEach(() => {
    server.use(http.get(`${PAGE}/api/*`, () => HttpResponse.json([])));
  });

  afterEach(() => {
    const { accounts } = appStores();
    for (const account of accounts.list()) {
      accounts.remove(account.key);
    }
    vi.mocked(navigateTo).mockClear();
    window.history.replaceState(null, '', '/');
  });

  it('signs in again with the admin scopes and then asks', async () => {
    signIn();
    const tokens: unknown[] = [];
    mockRegistration({}, PAGE);
    server.use(
      http.post(`${PAGE}/oauth/token`, async ({ request }) => {
        tokens.push(await request.json());

        return HttpResponse.json({ access_token: 'wide-token', scope: ADMIN_SCOPES });
      }),
    );
    const seen = mockAuthorize({ info: { body: WIDE_INFO } }, PAGE);
    window.history.replaceState(null, '', `/oauth/authorize?${REQUEST}`);
    render(
      <AppStateProvider>
        <Root />
      </AppStateProvider>,
    );

    fireEvent.click(await screen.findByRole('button', { name: '[ sign in again ]' }));
    await screen.findByRole('form', { name: 'Log in' });

    expect(screen.getByText(/Sign in again to grant them/u)).toBeVisible();

    fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'lain' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'hunter2hunter2' } });
    fireEvent.click(screen.getByRole('button', { name: '[ log in ]' }));
    fireEvent.click(await screen.findByRole('button', { name: '[ authorize ]' }));
    await screen.findByText('Returning to the app…');

    expect(tokens).toMatchObject([{ grant_type: 'password', scope: ADMIN_SCOPES }]);
    expect(appStores().accounts.list()).toMatchObject([
      { token: 'wide-token', scopes: ADMIN_SCOPES.split(' ') },
    ]);
    expect(seen.auth).toBe('Bearer wide-token');
  });
});
