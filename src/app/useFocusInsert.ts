/**
 * Focusing the command line while navigation mode is shown switches back to
 * insert mode, so the reader can type at once.
 */

import { useAppDispatch, useAppState } from '../state/StateContext';

/** The focus handler of the command line: it leaves navigation mode for insert mode. */
export function useFocusInsert(): () => void {
  const mode = useAppState().mode;
  const dispatch = useAppDispatch();
  return () => {
    if (mode === 'navigation') {
      dispatch({ type: 'mode', mode: 'insert' });
    }
  };
}
