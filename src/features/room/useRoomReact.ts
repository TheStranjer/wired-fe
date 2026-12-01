/**
 * The click handler of a room window's reaction chips (WFE-386): it toggles
 * the reader's reaction (./roomReact) and prints the error, if there is one,
 * into the window as a client message.
 */
import { reactInRoom } from './roomReact';
import { useMatrixSession } from '../../matrix/session';
import { useAppDispatch, useAppState } from '../../state/StateContext';
import type { ClickedReaction } from '../../views/MatrixReactions';
import type { WindowState } from '../../windows/model';

/** What a click on a chip of room window {@link win} does. */
export function useRoomReact(win: WindowState): (clicked: ClickedReaction) => void {
  const state = useAppState();
  const dispatch = useAppDispatch();
  const session = useMatrixSession(win.ref.accountKey);
  return (clicked) => {
    void reactInRoom({ state, win, session }, clicked).then((error) => {
      if (error !== null) {
        dispatch({
          type: 'print',
          windowId: win.id,
          date: new Date(),
          level: 'error',
          text: error,
        });
      }
    });
  };
}
