/**
 * Tests for the Matrix presence setter the app puts in the command context
 * (WFE-378): `setMatrixPresence` reaches the account's homeserver through the
 * refresh deps of the tree it is mounted in.
 */
import { renderHook } from '@testing-library/react';
import { HttpResponse } from 'msw';
import type { JSX, ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import { useCommandContext } from './useCommandContext';
import type { CommandContext } from '../commands/types';
import { isAway, setAway } from '../matrix/outgoingPresence';
import { RefresherProvider } from '../state/RefreshContext';
import { AppStateProvider } from '../state/StateContext';
import { fakeAttachments } from '../test/commandContext';
import { recordCalls } from '../test/matrixCalls';
import { matrixSetup } from '../test/matrixSession';
import { ORIGIN } from '../test/refreshHarness';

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

describe('the presence setter of the command context', () => {
  afterEach(() => {
    setAway(`${ORIGIN}#1`, false);
  });

  it('puts the presence for the account and holds the loop away', async () => {
    const seen = recordCalls(ORIGIN, () => HttpResponse.json({}));
    const { key, context } = mount();

    const answer = await context.setMatrixPresence(key, { presence: 'unavailable' });

    expect(answer).toBeNull();
    expect(seen.map((call) => call.method)).toStrictEqual(['PUT']);
    expect(isAway(key)).toBe(true);
  });
});
