/**
 * Gives the messages of a room window their short labels (WFE-385): whenever
 * the window's lines change, the ids of its sent messages go to the window's
 * label book (src/state/bufferLabels), where `/reply a3`, `/edit a3` and
 * `/delete a3` read them.
 */
import { useEffect } from 'react';

import { type RoomItem, isLabelled } from './roomItems';
import { useAppDispatch } from '../../state/StateContext';

/** Labels the sent messages of {@link items}, the lines of window {@link windowId}; null while the room has not loaded. */
export function useRoomLabels(windowId: string, items: readonly RoomItem[] | null): void {
  const dispatch = useAppDispatch();
  useEffect(() => {
    const ids = (items ?? []).filter(isLabelled).map((line) => line.eventId);
    dispatch({ type: 'matrixLabels', windowId, ids });
  }, [dispatch, windowId, items]);
}
