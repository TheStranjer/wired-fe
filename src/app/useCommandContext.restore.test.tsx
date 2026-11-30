/**
 * Tests for the key restore the app puts in the command context (WFE-398):
 * `restoreKeys` reaches the restore of the account through the refresh deps of
 * the tree it is mounted in, and says why it cannot start.
 */
import { renderHook } from '@testing-library/react';
import type { JSX, ReactNode } from 'react';
import { describe, expect, it } from 'vitest';

import { useCommandContext } from './useCommandContext';
import type { CommandContext } from '../commands/types';
import { RefresherProvider } from '../state/RefreshContext';
import { AppStateProvider } from '../state/StateContext';
import { fakeAttachments } from '../test/commandContext';
import { matrixSetup } from '../test/matrixSession';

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

describe('the key restore of the command context', () => {
  it('refuses with a line when the account has no key backup on', async () => {
    const { key, context } = mount();

    const answer = await context.verify.restoreKeys(key);

    expect(answer).toBe(
      'Key backup is not enabled for @lain@wired.example, so there are no keys to restore',
    );
  });
});
