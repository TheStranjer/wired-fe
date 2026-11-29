/**
 * Marks a room read as the reader looks at it (WFE-377): while the room
 * window is on screen, is the focused one and its log is scrolled to the
 * newest line, the newest event the server has confirmed goes out as
 * `m.fully_read` and as the read receipt (`m.read`, or `m.read.private` when
 * `matrixPrivateReceipts` is on), at most once every two seconds.
 */

import { useCallback } from 'react';

import { newestSentEventId } from './newestEvent';
import { useThrottledMarker } from './useThrottledMarker';
import { sendReadMarkers } from '../../api/matrix/readMarkers';
import { useMatrixSession } from '../../matrix/session';
import { isVisible } from '../../state/layoutSync';
import type { MatrixRoom } from '../../state/matrixSyncRoom';
import { useAppState } from '../../state/StateContext';
import type { WindowState } from '../../windows/model';

/** Sends the markers of {@link room} for the window {@link win} while it is being read; {@link atBottom} says the log shows its newest line. */
export function useReadMarkers(win: WindowState, room: MatrixRoom | null, atBottom: boolean): void {
  const state = useAppState();
  const session = useMatrixSession(win.ref.accountKey);
  const roomId = win.ref.target;
  const privateReceipt = state.settings.matrixPrivateReceipts;
  const reading = atBottom && state.windows.activeId === win.id && isVisible(state.layout, win.id);
  const send = useCallback(
    async (eventId: string): Promise<boolean> => {
      if (session === null || roomId === null) {
        return false;
      }
      const result = await sendReadMarkers(session, { roomId, eventId, privateReceipt });
      return result.ok;
    },
    [session, roomId, privateReceipt],
  );
  useThrottledMarker(reading && room !== null ? newestSentEventId(room) : null, send);
}
