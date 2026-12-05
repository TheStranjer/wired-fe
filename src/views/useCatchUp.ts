/**
 * How a window's loader hears the asks to catch up (decision 21): the counters
 * on its buffer, which the `catchUp` action bumps. A window is asked as one
 * part, a feed as one part per source. One catch-up per part is in flight at a
 * time, however many panes show the window; an ask made meanwhile is ignored,
 * not queued. Unmounting aborts what is in flight.
 */

import { useEffect, useRef } from 'react';

import { bufferFor } from '../state/selectors';
import { type Dispatch, useAppDispatch, useAppState } from '../state/StateContext';

/** One catch-up, which reports for itself and nothing once {@link signal} is aborted. */
export type CatchUpRun = (signal: AbortSignal) => Promise<void>;

/** One part of a window that catches up on its own, and how often it was asked. */
export type Asked = { readonly part: string; readonly asks: number };

/** A catch-up of the parts named. */
type PartsRun = (signal: AbortSignal, parts: ReadonlySet<string>) => Promise<void>;

/** The parts catching up now, per application (its one dispatch). */
const IN_FLIGHT = new WeakMap<Dispatch, Set<string>>();

/** Take the one place of {@link key}; the function that gives it back, or null while it is taken. */
function claim(app: Dispatch, key: string): (() => void) | null {
  const busy = IN_FLIGHT.get(app) ?? new Set<string>();
  IN_FLIGHT.set(app, busy);
  if (busy.has(key)) {
    return null;
  }
  busy.add(key);
  return () => {
    busy.delete(key);
  };
}

/** The parts asked again since {@link seen}, which is brought up to date. */
function askedSince(seen: Map<string, number>, asked: readonly Asked[]): readonly string[] {
  const again = asked.filter(({ part, asks }) => asks > (seen.get(part) ?? asks));
  for (const { part, asks } of asked) {
    seen.set(part, asks);
  }
  return again.map(({ part }) => part);
}

/** What was seen of window {@link windowId}, starting from what it was asked before now. */
function seenFrom(windowId: string, asked: readonly Asked[]) {
  return { windowId, seen: new Map(asked.map(({ part, asks }) => [part, asks])) };
}

/** The parts of {@link wanted} that are free to start, and how to give their places back. */
function claimParts(app: Dispatch, windowId: string, wanted: readonly string[]) {
  const held = wanted.flatMap((part) => {
    const release = claim(app, `${windowId}\n${part}`);
    return release === null ? [] : [{ part, release }];
  });
  return {
    parts: new Set(held.map(({ part }) => part)),
    release: () => {
      for (const one of held) {
        one.release();
      }
    },
  };
}

/** Run {@link run} for the parts of window {@link windowId} each time they are asked. */
export function useCatchUpParts(windowId: string, asked: readonly Asked[], run: PartsRun): void {
  const dispatch = useAppDispatch();
  // Asks made before this loader was mounted are not its to answer.
  const seenRef = useRef(seenFrom(windowId, asked));
  const inflightRef = useRef(new Set<AbortController>());
  useEffect(() => {
    const inflight = inflightRef.current;
    return () => {
      for (const controller of inflight) {
        controller.abort();
      }
    };
  }, []);
  useEffect(() => {
    if (seenRef.current.windowId !== windowId) {
      seenRef.current = seenFrom(windowId, asked);
    }
    const { parts, release } = claimParts(
      dispatch,
      windowId,
      askedSince(seenRef.current.seen, asked),
    );
    if (parts.size === 0) {
      return;
    }
    const controller = new AbortController();
    const inflight = inflightRef.current;
    inflight.add(controller);
    void run(controller.signal, parts).finally(() => {
      release();
      inflight.delete(controller);
    });
  });
}

/** Run {@link run} each time window {@link windowId} is asked to catch up. */
export function useCatchUp(windowId: string, run: CatchUpRun): void {
  const { catchUps } = bufferFor(useAppState(), windowId);
  useCatchUpParts(windowId, [{ part: '', asks: catchUps }], run);
}
