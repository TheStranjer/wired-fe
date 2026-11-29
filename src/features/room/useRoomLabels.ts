/**
 * Gives the message lines of a room window their short labels (WFE-386,
 * AGENTS.md "Every post has a short label"): every message that the server has
 * confirmed is offered to the window's label book, so `[a3]` can name it to
 * `/react`. An unsent echo, a deleted message and a state line get none.
 */
import { useEffect } from 'react';

import { isStateLine, type RoomItem } from './roomItems';
import { useAppDispatch } from '../../state/StateContext';

/** The event ids of the lines of {@link items} that can be named: confirmed, live messages. */
export function labelableIds(items: readonly RoomItem[] | null): readonly string[] {
  return (items ?? []).flatMap((item) =>
    isStateLine(item) || item.pending || item.failed || item.redacted ? [] : [item.eventId],
  );
}

/** Labels the lines of {@link items} in the buffer of window {@link windowId}, whenever they change. */
export function useRoomLabels(windowId: string, items: readonly RoomItem[] | null): void {
  const dispatch = useAppDispatch();
  useEffect(() => {
    dispatch({ type: 'labelEvents', windowId, ids: labelableIds(items) });
  }, [dispatch, windowId, items]);
}
