/**
 * A click in a room window that runs a command line (decision 6): the line
 * goes through the line runner, as typing it would, so command and click stay
 * one path. Commands act on the focused window, so a window that is not
 * focused is focused first, and the run waits one microtask for the app to
 * register the runner of that new focus. A refusal prints as an error line in
 * the window.
 */

import { printAction } from '../../state/appState';
import { useAppDispatch, useAppState } from '../../state/StateContext';
import { useLineRunner } from '../../views/LineRunnerContext';

/** The function that runs one command line as the window {@link windowId}. */
export function useRoomLine(windowId: string): (line: string) => void {
  const focused = useAppState().windows.activeId === windowId;
  const dispatch = useAppDispatch();
  const run = useLineRunner();
  return (line) => {
    if (!focused) {
      dispatch({ type: 'windows', action: { type: 'activate', id: windowId } });
    }
    void Promise.resolve()
      .then(async () => await run([line]))
      .then((outcome) => {
        if (!outcome.ok) {
          dispatch(printAction(windowId, 'error', outcome.message));
        }
      });
  };
}
