/**
 * Tests for the Matrix profile fetch's guard (WFE-379): an answer that arrives
 * after the window went away is dropped. The fetch is held in the test's hand
 * so the order of events is exact; the answers themselves are
 * ./MatrixWhois.test's.
 */
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { useMatrixProfile } from './useMatrixProfile';
import type { ApiError } from '../../api/errors';
import { type MatrixProfile, getProfile } from '../../api/matrix/profile';
import { type Result, ok } from '../../lib/result';
import { AppStateProvider } from '../../state/StateContext';
import { ACCOUNT, roomDesk, roomSync } from '../../test/roomWindow';

vi.mock(import('../../api/matrix/profile'), () => ({ getProfile: vi.fn() }));

describe(useMatrixProfile, () => {
  it('drops the answer of a fetch that was aborted with the window', async () => {
    let answer: () => void = () => undefined;
    const pending = new Promise<Result<MatrixProfile, ApiError>>((resolve) => {
      answer = () => {
        resolve(ok({ displayName: 'Bob', avatarUrl: null }));
      };
    });
    const signals: (AbortSignal | undefined)[] = [];
    vi.mocked(getProfile).mockImplementation(async (_session, _userId, signal) => {
      signals.push(signal);
      return await pending;
    });
    const wrapper = ({ children }: { readonly children: ReactNode }): ReactNode => (
      <AppStateProvider initial={roomDesk(roomSync({}))}>{children}</AppStateProvider>
    );
    const { result, unmount } = renderHook(
      () => useMatrixProfile(ACCOUNT.key, '@bob:wired.example'),
      { wrapper },
    );

    unmount();
    await act(async () => {
      answer();
      await pending;
    });

    expect(signals[0]?.aborted).toBe(true);
    expect(result.current).toStrictEqual({ profile: null, failure: null });
  });
});
