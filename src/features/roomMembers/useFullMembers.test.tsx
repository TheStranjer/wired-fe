/**
 * Tests for the full-member fetch's guard (WFE-379): an answer that arrives
 * after the window went away is dropped, whatever it says. The fetch itself is
 * held in the test's hand so the order of events is exact; the happy and
 * failing paths are the window's tests (./RoomMembersWindow.test).
 */
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { useFullMembers } from './useFullMembers';
import type { ApiError } from '../../api/errors';
import type { ClientEvent } from '../../api/matrix/event';
import { getRoomMembers } from '../../api/matrix/members';
import { type Result, ok } from '../../lib/result';
import { AppStateProvider } from '../../state/StateContext';
import { membersDesk } from '../../test/roomMembersDesk';
import { ACCOUNT, ROOM_ID, roomSync } from '../../test/roomWindow';

vi.mock(import('../../api/matrix/members'), () => ({ getRoomMembers: vi.fn() }));

describe(useFullMembers, () => {
  it('drops the answer of a fetch that was aborted with the window', async () => {
    let answer: () => void = () => undefined;
    const pending = new Promise<Result<readonly ClientEvent[], ApiError>>((resolve) => {
      answer = () => {
        resolve(ok([]));
      };
    });
    const signals: (AbortSignal | undefined)[] = [];
    vi.mocked(getRoomMembers).mockImplementation(async (_session, _options, signal) => {
      signals.push(signal);
      return await pending;
    });
    const wrapper = ({ children }: { readonly children: ReactNode }): ReactNode => (
      <AppStateProvider initial={membersDesk(roomSync({}))}>{children}</AppStateProvider>
    );
    const { result, unmount } = renderHook(
      () => useFullMembers({ accountKey: ACCOUNT.key, roomId: ROOM_ID }, false),
      { wrapper },
    );

    unmount();
    await act(async () => {
      answer();
      await pending;
    });

    expect(signals[0]?.aborted).toBe(true);
    expect(result.current).toBeNull();
  });
});
