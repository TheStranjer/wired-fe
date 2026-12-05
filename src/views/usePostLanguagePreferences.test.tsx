/**
 * Tests for learning the accounts' posting languages (WFE-467): nothing before
 * the session has started, then one question per token, its answer kept in the
 * app state and a refusal or an unset preference left alone.
 */
import { renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import type { JSX, ReactNode } from 'react';
import { describe, expect, it } from 'vitest';

import { usePostLanguagePreferences } from './usePostLanguagePreferences';
import { accountKey, type StoredAccount } from '../accounts/accountStore';
import { initialAppState } from '../state/appState';
import { appReducer } from '../state/reducer';
import { AppStateProvider, useAppState } from '../state/StateContext';
import { server } from '../test/server';

const ORIGIN = 'https://wired.example';

/** An account on {@link ORIGIN} with the id {@link id}. */
function account(id: string): StoredAccount {
  return {
    key: accountKey(ORIGIN, id),
    origin: ORIGIN,
    accountId: id,
    handle: `user${id}@wired.example`,
    token: `token-${id}`,
    refreshToken: null,
    expiresAt: null,
  };
}

const ACCOUNTS = [account('1'), account('2'), account('3')];

/** Answers by token: German, nothing set, and a refusal; the tokens asked with are kept. */
function serve(): readonly string[] {
  const asked: string[] = [];
  server.use(
    http.get(`${ORIGIN}/api/v1/accounts/verify_credentials`, ({ request }) => {
      const token = String(request.headers.get('authorization')).replace('Bearer ', '');
      asked.push(token);
      if (token === 'token-3') {
        return HttpResponse.json({ error: 'No' }, { status: 403 });
      }
      return HttpResponse.json({ source: token === 'token-1' ? { language: 'de' } : {} });
    }),
  );
  return asked;
}

/** The hook over a session signed in to {@link ACCOUNTS}. */
function mount(ready: boolean) {
  const initial = appReducer(initialAppState(), {
    type: 'accounts',
    accounts: ACCOUNTS,
    activeKey: null,
  });
  const wrapper = ({ children }: { readonly children: ReactNode }): JSX.Element => (
    <AppStateProvider initial={initial}>{children}</AppStateProvider>
  );
  return renderHook(
    (isReady: boolean) => {
      usePostLanguagePreferences(isReady);
      return useAppState().postLanguage.preferred;
    },
    { initialProps: ready, wrapper },
  );
}

describe(usePostLanguagePreferences, () => {
  it('asks nothing before the session has started', () => {
    const asked = serve();
    mount(false);

    expect(asked).toStrictEqual([]);
  });

  it('asks each token once and keeps the preferences that are set', async () => {
    const asked = serve();
    const hook = mount(false);
    hook.rerender(true);
    await waitFor(() => {
      expect(asked).toHaveLength(3);
      expect([...hook.result.current]).toStrictEqual([[account('1').key, 'de']]);
    });
    hook.rerender(false);
    hook.rerender(true);

    expect(asked).toHaveLength(3);
  });
});
