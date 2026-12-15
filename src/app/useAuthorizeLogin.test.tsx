/**
 * Tests for the authorization login callback (WFE-518): the usual login asks
 * for no extra scopes, the wider one asks for the wider scopes, and an account
 * that comes of either is handed on. The login itself is tested beside its
 * module; here it is a stub that also runs the detection clock it is given.
 */
import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { loginForAuthorize } from './authorizeLogin';
import { useAuthorizeLogin } from './useAuthorizeLogin';
import { WIDER_LOGIN_SCOPES } from '../accounts/accountRole';
import type { StoredAccount } from '../accounts/accountStore';
import type { Detect } from '../capabilities/detect';
import { err } from '../lib/result';
import { AppStateProvider } from '../state/StateContext';

vi.mock(import('./authorizeLogin'), () => ({ loginForAuthorize: vi.fn() }));

/** Detection is not under test: the clock it is handed is run, and it fails. */
vi.mock(import('../capabilities/profileCache'), async (importOriginal) => ({
  ...(await importOriginal()),
  refreshingDetect: (_storage, _detect, now) => {
    now();
    return vi.fn<Detect>().mockResolvedValue(err({ kind: 'network', message: 'offline' }));
  },
}));

const ACCOUNT: StoredAccount = {
  key: 'https://wired.example#1',
  origin: 'https://wired.example',
  accountId: '1',
  handle: 'lain@wired.example',
  token: 'token',
  refreshToken: null,
  expiresAt: null,
};

const VALUES = { instance: '', username: 'lain', password: 'hunter2hunter2' };

/** The callback, for a login that produces {@link ACCOUNT}. */
function setup(onAccount = vi.fn()): ReturnType<typeof useAuthorizeLogin> {
  const { result } = renderHook(() => useAuthorizeLogin('https://wired.example', onAccount), {
    wrapper: ({ children }: { readonly children: ReactNode }) => (
      <AppStateProvider>{children}</AppStateProvider>
    ),
  });
  return result.current;
}

describe(useAuthorizeLogin, () => {
  beforeEach(() => {
    vi.mocked(loginForAuthorize).mockImplementation(async (_values, env) => {
      env.now();
      await Promise.resolve();
      return { kind: 'ok', account: ACCOUNT };
    });
  });

  it('asks for the usual scopes and hands on the account', async () => {
    const onAccount = vi.fn();
    const login = setup(onAccount);

    await login(VALUES, false);

    expect(vi.mocked(loginForAuthorize).mock.calls[0]?.[1]).not.toHaveProperty('scopes');
    expect(onAccount).toHaveBeenCalledExactlyOnceWith(ACCOUNT);
  });

  it('asks for the wider scopes when signing in again', async () => {
    const login = setup();

    await login(VALUES, true);

    expect(vi.mocked(loginForAuthorize).mock.calls[0]?.[1]).toMatchObject({
      scopes: WIDER_LOGIN_SCOPES,
    });
  });

  it('hands on nothing when the login fails', async () => {
    vi.mocked(loginForAuthorize).mockResolvedValue({ kind: 'error', message: 'no' });
    const onAccount = vi.fn();
    const login = setup(onAccount);

    await login(VALUES, false);

    expect(onAccount).not.toHaveBeenCalled();
  });
});
