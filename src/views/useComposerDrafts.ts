/**
 * Unsent drafts of the composer windows (WFE-465), mounted once by the shell,
 * since a composer can close while it is shown nowhere. It keeps the drafts of
 * composers that closed without sending (src/state/composerDrafts notes them),
 * restores the kept draft into a composer that opens, and keeps the open ones
 * when the page goes away.
 */

import { useEffect, useRef } from 'react';

import { useDraftShelf } from './DraftShelfContext';
import type { AppState } from '../state/appState';
import { composerFields } from '../state/composerActions';
import { composerSnapshots } from '../state/composerDrafts';
import { composerTarget, draftContext, keepBox } from '../state/drafts';
import { useAppDispatch, useAppState } from '../state/StateContext';
import type { WindowState } from '../windows/model';

/** The composer windows of {@link state} nobody has looked at yet. */
function unopened(state: AppState): readonly WindowState[] {
  return state.windows.windows.filter(
    (win) => win.ref.kind === 'composer' && state.composers.get(win.id)?.memory === undefined,
  );
}

/** Keep the open composers' drafts when the page goes away. */
function useKeepOnPageHide(state: AppState): void {
  const shelf = useDraftShelf();
  const latestRef = useRef(state);
  useEffect(() => {
    latestRef.current = state;
  });
  useEffect(() => {
    const keep = (): void => {
      for (const snapshot of composerSnapshots(latestRef.current)) {
        keepBox(shelf, snapshot);
      }
    };
    window.addEventListener('pagehide', keep);
    return () => {
      window.removeEventListener('pagehide', keep);
    };
  }, [shelf]);
}

/** Keep and restore the composers' drafts. */
export function useComposerDrafts(): void {
  const state = useAppState();
  const dispatch = useAppDispatch();
  const shelf = useDraftShelf();
  const { closedDrafts } = state;
  // Closed ones first, so a composer opening in the same breath finds them.
  useEffect(() => {
    if (closedDrafts.length === 0) {
      return;
    }
    for (const snapshot of closedDrafts) {
      keepBox(shelf, snapshot);
    }
    dispatch({ type: 'draftsKept' });
  }, [closedDrafts, shelf, dispatch]);
  useEffect(() => {
    for (const { id, ref } of unopened(state)) {
      const context = draftContext(composerTarget(composerFields(state, id)));
      const saved = shelf.find(ref.accountKey, context);
      dispatch({ type: 'composerOpened', windowId: id, saved });
    }
  }, [state, shelf, dispatch]);
  useKeepOnPageHide(state);
}
