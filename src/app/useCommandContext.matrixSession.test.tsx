/**
 * Tests for the Matrix session the app puts in the command context (WFE-408):
 * `matrixSession` is the account's bound session, so a call refused with
 * `M_UNKNOWN_TOKEN` trades the refresh token once and is retried; an account
 * without a Matrix identity has none.
 */
import { renderHook } from '@testing-library/react';
import type { JSX, ReactNode } from 'react';
import { describe, expect, it } from 'vitest';

import { useCommandContext } from './useCommandContext';
import type { CommandContext } from '../commands/types';
import { ok } from '../lib/result';
import { RefresherProvider } from '../state/RefreshContext';
import { AppStateProvider } from '../state/StateContext';
import { fakeAttachments } from '../test/commandContext';
import { IDENTITY, WHOAMI, matrixSetup, serveWhoami } from '../test/matrixSession';
import { newPair, serveRefresh } from '../test/refreshHarness';

/** Mounts the hook for lain with Matrix; returns her account key and the context. */
function mount(): { readonly key: string; readonly context: CommandContext } {
  const { deps, key } = matrixSetup();
  const { refresher } = deps;
  const wrapper = (props: { readonly children: ReactNode }): JSX.Element => (
    <AppStateProvider initial={deps.getState()}>
      {refresher === null ? (
        props.children
      ) : (
        <RefresherProvider refresher={refresher}>{props.children}</RefresherProvider>
      )}
    </AppStateProvider>
  );
  const attachments = fakeAttachments();
  const { result } = renderHook(() => useCommandContext(() => undefined, attachments, ''), {
    wrapper,
  });
  return { key, context: result.current };
}

describe('the Matrix session of the command context', () => {
  it('refreshes the token once when the homeserver refuses it', async () => {
    serveWhoami();
    const refresh = serveRefresh(newPair);
    const { key, context } = mount();

    const result = await context.matrixSession(key)?.request(WHOAMI);

    expect(result).toStrictEqual(ok({ user_id: IDENTITY.userId }));
    expect(refresh.requests()).toBe(1);
  });

  it('is null for an account that is not signed in', () => {
    const { context } = mount();

    expect(context.matrixSession('https://other.example#9')).toBeNull();
  });
});
