/**
 * Keeps a room window's title at the room's display name (WFE-367): a window
 * opens titled by the room id, since the name is only known once `/sync` has
 * delivered the room, and is retitled as the name arrives or changes.
 */

import { useEffect } from 'react';

import { useAppDispatch } from '../../state/StateContext';
import type { WindowState } from '../../windows/model';

/** Retitles {@link win} to {@link name} whenever they differ; a null name (room not synced) leaves the title be. */
export function useRoomTitle(win: WindowState, name: string | null): void {
  const dispatch = useAppDispatch();
  const { id, title } = win;
  useEffect(() => {
    if (name !== null && name !== title) {
      dispatch({ type: 'windows', action: { type: 'retitle', id, title: name } });
    }
  }, [dispatch, id, name, title]);
}
