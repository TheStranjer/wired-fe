/**
 * What the room window's Leave button does (WFE-372, decision 6): run `/part`
 * through the line runner, as typing it would, so command and click stay one
 * path. `/part` acts on the focused window, so a window that is not focused is
 * focused first, and the run waits one microtask for the app to register the
 * runner of that new focus. A refusal prints as an error line in the window.
 */

import { printAction } from '../../state/appState';
import { useAppDispatch, useAppState } from '../../state/StateContext';
import { useLineRunner } from '../../views/LineRunnerContext';
import type { WindowState } from '../../windows/model';

/** The command line the button runs. */
const PART_LINE = '/part';

/** The handler of the Leave button of the room window {@link win}. */
export function useRoomLeave(win: WindowState): () => void {
  const focused = useAppState().windows.activeId === win.id;
  const dispatch = useAppDispatch();
  const run = useLineRunner();
  return () => {
    if (!focused) {
      dispatch({ type: 'windows', action: { type: 'activate', id: win.id } });
    }
    void Promise.resolve()
      .then(async () => await run([PART_LINE]))
      .then((outcome) => {
        if (!outcome.ok) {
          dispatch(printAction(win.id, 'error', outcome.message));
        }
      });
  };
}
