/**
 * Whether somebody is looking at the tab (decision 21): the page visible and
 * its window focused, reported to the app state as both change. With the pane
 * focus it decides which window is attended (src/state/attention).
 */

import { useEffect } from 'react';

import { useAppDispatch } from '../state/StateContext';

/** Keep the app state told whether {@link page} is visible and focused. */
export function useTabAttention(page: Document = document): void {
  const dispatch = useAppDispatch();
  useEffect(() => {
    const view = page.defaultView;
    const report = (): void => {
      const attended = page.visibilityState === 'visible' && page.hasFocus();
      dispatch({ type: 'tabAttention', attended });
    };
    report();
    page.addEventListener('visibilitychange', report);
    view?.addEventListener('focus', report);
    view?.addEventListener('blur', report);
    return () => {
      page.removeEventListener('visibilitychange', report);
      view?.removeEventListener('focus', report);
      view?.removeEventListener('blur', report);
    };
  }, [page, dispatch]);
}
