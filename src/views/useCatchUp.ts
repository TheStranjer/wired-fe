/**
 * How a window's loader hears the asks to catch up (decision 21): the buffer's
 * `catchUps` counter, which the `catchUp` action bumps. One catch-up per window
 * is in flight at a time, however many panes show it; an ask made meanwhile is
 * ignored, not queued. Unmounting aborts what is in flight.
 */

import { useEffect, useRef } from 'react';

import { bufferFor } from '../state/selectors';
import { type Dispatch, useAppDispatch, useAppState } from '../state/StateContext';

/** One catch-up, which reports for itself and nothing once {@link signal} is aborted. */
export type CatchUpRun = (signal: AbortSignal) => Promise<void>;

/** The windows catching up now, per application (its one dispatch). */
const IN_FLIGHT = new WeakMap<Dispatch, Set<string>>();

/** Take the window's one place; the function that gives it back, or null while it is taken. */
function claim(app: Dispatch, windowId: string): (() => void) | null {
  const busy = IN_FLIGHT.get(app) ?? new Set<string>();
  IN_FLIGHT.set(app, busy);
  if (busy.has(windowId)) {
    return null;
  }
  busy.add(windowId);
  return () => {
    busy.delete(windowId);
  };
}

/** Run {@link run} each time window {@link windowId} is asked to catch up. */
export function useCatchUp(windowId: string, run: CatchUpRun): void {
  const dispatch = useAppDispatch();
  const { catchUps } = bufferFor(useAppState(), windowId);
  // Asks made before this loader was mounted are not its to answer.
  const handledRef = useRef({ windowId, catchUps });
  const runRef = useRef(run);
  const inflightRef = useRef<AbortController | null>(null);
  useEffect(() => () => inflightRef.current?.abort(), []);
  useEffect(() => {
    runRef.current = run;
  });
  useEffect(() => {
    const handled = handledRef.current;
    handledRef.current = { windowId, catchUps };
    if (handled.windowId !== windowId || handled.catchUps === catchUps) {
      return;
    }
    const release = claim(dispatch, windowId);
    if (release === null) {
      return;
    }
    const controller = new AbortController();
    inflightRef.current = controller;
    void runRef.current(controller.signal).finally(release);
  }, [catchUps, windowId, dispatch]);
}
