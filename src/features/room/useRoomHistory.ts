/**
 * The scrollback of one room window (WFE-370): what the window's history
 * loader is doing, and the ways to start it. One request runs at a time per
 * window (a second ask while one is out is dropped); a failure stays until
 * the user retries. The asks are the top of the log (`reachTop`), the gap
 * marker and the retry (`load`), and the `/more` command and its key, which
 * count up the window's buffer `olderRequests` exactly as they do for a feed.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

import { loadHistory } from './roomHistory';
import { useMatrixSession } from '../../matrix/session';
import { type PagingMode, pagingToken } from '../../state/matrixPaging';
import type { MatrixRoom } from '../../state/matrixSyncRoom';
import { bufferFor } from '../../state/selectors';
import { useAppDispatch, useAppState } from '../../state/StateContext';
import type { WindowState } from '../../windows/model';

/** What the loader is doing: nothing, waiting on the homeserver, or stopped by a failure of {@link mode}. */
export type HistoryStatus = {
  readonly phase: 'idle' | 'loading' | 'failed';
  readonly mode: PagingMode;
};

/** What the room window gets from {@link useRoomHistory}. */
export type RoomHistory = {
  readonly status: HistoryStatus;
  /** Starts paging in {@link PagingMode}; ignored while a request is out or there is nothing to page. */
  readonly load: (mode: PagingMode) => void;
  /** The log was scrolled to its top: asks for older events unless the loader is busy or has failed. */
  readonly reachTop: () => void;
};

/** The history loader of the room window {@link win}, whose room (null until synced) is {@link room}. */
export function useRoomHistory(win: WindowState, room: MatrixRoom | null): RoomHistory {
  const dispatch = useAppDispatch();
  const { olderRequests } = bufferFor(useAppState(), win.id);
  const session = useMatrixSession(win.ref.accountKey);
  const busyRef = useRef(false);
  const handledRef = useRef(olderRequests);
  const [status, setStatus] = useState<HistoryStatus>({ phase: 'idle', mode: 'older' });

  const load = useCallback(
    (mode: PagingMode) => {
      if (busyRef.current || session === null || room === null) {
        return;
      }
      if (pagingToken(room, mode) === null) {
        return;
      }
      busyRef.current = true;
      setStatus({ phase: 'loading', mode });
      const target = { session, dispatch, roomId: room.state.roomId };
      void loadHistory(target, room, mode).then((ok) => {
        busyRef.current = false;
        setStatus({ phase: ok ? 'idle' : 'failed', mode });
      });
    },
    [session, room, dispatch],
  );

  const reachTop = useCallback(() => {
    if (status.phase === 'idle') {
      load('older');
    }
  }, [status.phase, load]);

  useEffect(() => {
    if (olderRequests !== handledRef.current) {
      handledRef.current = olderRequests;
      load('older');
    }
  }, [olderRequests, load]);

  return { status, load, reachTop };
}
