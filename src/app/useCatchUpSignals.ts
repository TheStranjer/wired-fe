/**
 * The catch-up signals the browser gives (decision 21), mounted once in the
 * app root: the tab coming back after {@link RESUME_MIN_AWAY_MS} or more
 * hidden, and the network coming back. The other two are reported where they
 * happen: a stream reconnecting (../views/streamEntry) and a post going out
 * (../state/postStatus and the commands that create their own).
 */

import { useEffect } from 'react';

import { signalAction } from '../state/catchUpSignal';
import { useAppDispatch } from '../state/StateContext';
import type { Dispatch } from '../state/StateContext';

/** How long a tab must have been hidden for its return to catch windows up. */
export const RESUME_MIN_AWAY_MS = 120_000;

/** Where the signals come from: the document, the window and the clock. */
export type CatchUpSignalEnv = {
  readonly document: EventTarget & { readonly visibilityState: DocumentVisibilityState };
  readonly window: EventTarget;
  readonly now: () => number;
};

/** The real page and the real clock. */
const BROWSER: CatchUpSignalEnv = { document, window, now: () => Date.now() };

/** Report a `resumed` for each long enough absence; the returned function stops. */
function watchResume(env: CatchUpSignalEnv, dispatch: Dispatch): () => void {
  const hidden = (): boolean => env.document.visibilityState === 'hidden';
  let hiddenAt = hidden() ? env.now() : null;
  const onChange = (): void => {
    if (hidden()) {
      hiddenAt = env.now();
      return;
    }
    const awayMs = hiddenAt === null ? 0 : env.now() - hiddenAt;
    hiddenAt = null;
    if (awayMs >= RESUME_MIN_AWAY_MS) {
      dispatch(signalAction({ kind: 'resumed', awayMs }));
    }
  };
  env.document.addEventListener('visibilitychange', onChange);
  return () => {
    env.document.removeEventListener('visibilitychange', onChange);
  };
}

/** Report an `online` each time the network comes back; the returned function stops. */
function watchOnline(env: CatchUpSignalEnv, dispatch: Dispatch): () => void {
  const onOnline = (): void => {
    dispatch(signalAction({ kind: 'online' }));
  };
  env.window.addEventListener('online', onOnline);
  return () => {
    env.window.removeEventListener('online', onOnline);
  };
}

/** Listen for the browser's signals; {@link env} must keep its identity between renders. */
export function useCatchUpSignals(env: CatchUpSignalEnv = BROWSER): void {
  const dispatch = useAppDispatch();
  useEffect(() => {
    const stopResume = watchResume(env, dispatch);
    const stopOnline = watchOnline(env, dispatch);
    return () => {
      stopResume();
      stopOnline();
    };
  }, [env, dispatch]);
}
