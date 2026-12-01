/**
 * Tests for the Matrix reaction sender the app puts in the command context
 * (WFE-411): `toggleMatrixReaction` sends as the account, through the matrix
 * layer, so a room the account does not have says so and sends nothing.
 */
import { renderHook } from '@testing-library/react';
import { HttpResponse } from 'msw';
import type { JSX, ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { useCommandContext } from './useCommandContext';
import { AppStateProvider } from '../state/StateContext';
import { fakeAttachments } from '../test/commandContext';
import { recordCalls } from '../test/matrixCalls';
import { matrixSetup } from '../test/matrixSession';
import { ORIGIN } from '../test/refreshHarness';

describe('the reaction sender of the command context', () => {
  it('refuses a room the account does not have and sends nothing', async () => {
    const seen = recordCalls(ORIGIN, () => HttpResponse.json({}));
    const { deps, key } = matrixSetup();
    const wrapper = (props: { readonly children: ReactNode }): JSX.Element => (
      <AppStateProvider initial={deps.getState()}>{props.children}</AppStateProvider>
    );
    const attachments = fakeAttachments();
    const setInput = vi.fn();
    const { result } = renderHook(() => useCommandContext(setInput, attachments, ''), {
      wrapper,
    });

    const answer = await result.current.toggleMatrixReaction(key, {
      roomId: '!none:wired.example',
      eventId: '$1',
      key: '👍',
      ownReactionId: null,
    });

    expect(answer).toBe('This room has not loaded yet, so nothing was sent');
    expect(seen).toStrictEqual([]);
  });
});
