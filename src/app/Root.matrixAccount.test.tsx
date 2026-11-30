/**
 * Tests for the Matrix account-management link in the running shell (WFE-356):
 * a page loaded at `/matrix/account?action=...` (or a hash change to it) opens
 * the account window as a float for the account signed in to this instance,
 * taking the request out of the address bar; with nobody signed in the login
 * box comes first and the window opens once it succeeds. The real startup runs
 * (it is what turns the path into the hash); the instance is answered over MSW.
 * Each action's screen is tested beside the window, in features/matrixAccount.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Root } from './Root';
import { appStores } from './stores';
import { detectInstance } from '../capabilities/detect';
import { ok } from '../lib/result';
import { AppStateProvider } from '../state/StateContext';
import { MATRIX_PROFILE } from '../test/matrixSession';
import { mockRegistration } from '../test/registrationServer';
import { server } from '../test/server';

/** Reading an instance is tested beside its module; here it fails, unless a test says what it found. */
vi.mock(import('../capabilities/detect'), async (importOriginal) => ({
  ...(await importOriginal()),
  detectInstance: vi
    .fn()
    .mockResolvedValue({ ok: false, error: { kind: 'network', message: 'offline' } }),
}));

/** The origin the page is on; a same-origin build signs in here. */
const PAGE = window.location.origin;

/** The line the window shows for an account that has no Matrix identity, which these tests' account has not. */
const NO_MATRIX = 'This account has no Matrix identity here.';

/** The line the devices window shows for an account that has no Matrix identity. */
const NO_SESSIONS = 'Sessions are not available for this account';

/** Render the shell at {@link url}. */
function open(url: string): void {
  window.history.replaceState(null, '', url);
  render(
    <AppStateProvider>
      <Root />
    </AppStateProvider>,
  );
}

/** Sign lain in to the page's own instance, as an earlier session did. */
function signIn(): void {
  appStores().accounts.add({
    origin: PAGE,
    accountId: '1',
    handle: 'lain@localhost',
    token: 'seeded-token',
    refreshToken: null,
    expiresAt: null,
  });
}

describe('the Matrix account link', () => {
  beforeEach(() => {
    server.use(http.get(`${PAGE}/api/*`, () => HttpResponse.json([])));
  });

  afterEach(() => {
    vi.mocked(detectInstance).mockResolvedValue({
      ok: false,
      error: { kind: 'network', message: 'offline' },
    });
    const { accounts } = appStores();
    for (const account of accounts.list()) {
      accounts.remove(account.key);
    }
    window.history.replaceState(null, '', '/');
  });

  it('opens the window from the path and takes the request out of the address bar', async () => {
    signIn();
    open('/matrix/account?action=org.matrix.profile');

    const region = await screen.findByRole('region', { name: 'Matrix account' });

    expect(region).toHaveTextContent(NO_MATRIX);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(window.location.hash).toBe('');
    expect(window.location.pathname).toBe('/');
    expect(window.location.search).toBe('');
  });

  it('opens the window when the hash changes to a request', async () => {
    signIn();
    open('/');
    await screen.findByText('Present day. Present time.');
    window.history.replaceState(null, '', '/#/matrix/account?action=org.matrix.profile');
    fireEvent(window, new HashChangeEvent('hashchange'));

    const region = await screen.findByRole('region', { name: 'Matrix account' });

    expect(region).toBeInTheDocument();
  });

  it('opens the devices window for the sessions list', async () => {
    signIn();
    open('/matrix/account?action=org.matrix.sessions_list');

    const found = await screen.findByText(NO_SESSIONS);

    expect(found).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Matrix account' })).not.toBeInTheDocument();
    expect(window.location.hash).toBe('');
  });

  it('signs in first when nobody is, then opens the window', async () => {
    vi.mocked(detectInstance).mockResolvedValue(ok({ ...MATRIX_PROFILE, origin: PAGE }));
    mockRegistration({ appToken: { body: { access_token: 'user-token' } } }, PAGE);
    open('/matrix/account?action=org.matrix.cross_signing_reset');
    await screen.findByRole('dialog', { name: 'Sign in to manage your Matrix account' });

    expect(screen.queryByRole('region', { name: 'Matrix account' })).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'lain' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'hunter2hunter2' } });
    fireEvent.click(screen.getByRole('button', { name: '[ log in ]' }));

    const region = await screen.findByRole('region', { name: 'Matrix account' });

    expect(region).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('closes the sign-in with Escape and opens nothing', async () => {
    open('/matrix/account?action=org.matrix.profile');

    fireEvent.keyDown(
      await screen.findByRole('dialog', { name: 'Sign in to manage your Matrix account' }),
      { key: 'Escape' },
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Matrix account' })).not.toBeInTheDocument();
  });

  it('does not open for an ordinary page', async () => {
    open('/');
    await screen.findByText('Present day. Present time.');

    expect(screen.queryByRole('region', { name: 'Matrix account' })).not.toBeInTheDocument();
  });
});
