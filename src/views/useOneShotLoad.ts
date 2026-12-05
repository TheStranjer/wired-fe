/**
 * The one-shot load of a targeted window (AGENTS.md "Windows, like IRC
 * buffers", src/views): the shape the thread, search and DM windows share —
 * while the window's buffer is idle and its account can sign a fetch, run
 * the window's own load once against its target, and abort what is in
 * flight when the window closes. The load itself is the caller's: it gets
 * the target, the cancel signal and a {@link WithToken} that runs each of
 * its calls with the account's session, refreshing an expired token once
 * (src/state/refreshSession), as one {@link OneShotJob}, the way
 * ./usePagedBuffer hands a paged window its pages.
 */

import { useEffect, useRef } from 'react';

import { useCatchUp } from './useCatchUp';
import { type ApiError, describeApiError } from '../api/errors';
import { printAction } from '../state/appState';
import type { LineLevel } from '../state/buffer';
import { loadAction } from '../state/pageActions';
import { useRefreshDeps } from '../state/RefreshContext';
import { type WithToken, withFreshToken } from '../state/refreshSession';
import { bufferFor, loadKeyFor } from '../state/selectors';
import type { Dispatch } from '../state/StateContext';
import { useAppDispatch, useAppState } from '../state/StateContext';

/** One targeted load: the window's way to call the API, its target and a cancel signal. */
export type OneShotJob = {
  /** Runs a call with the window account's session, refreshing an expired token once. */
  readonly withToken: WithToken;
  /** The handle, tag or status id the window's ref carries. */
  readonly target: string;
  readonly windowId: string;
  readonly signal: AbortSignal;
  readonly dispatch: Dispatch;
};

/** What the window does with its job; resolves once the load has reported. */
export type OneShotRun = (job: OneShotJob) => Promise<void>;

/** Print {@link text} at {@link level} into the job's window's scrollback. */
export function printToJob(
  job: Pick<OneShotJob, 'windowId' | 'dispatch'>,
  level: LineLevel,
  text: string,
): void {
  job.dispatch(printAction(job.windowId, level, text));
}

/** Print why the load never answered, once, and fail the window's load. */
export function failJob(job: Pick<OneShotJob, 'windowId' | 'dispatch'>, error: ApiError): void {
  printToJob(job, 'error', describeApiError(error));
  job.dispatch(loadAction(job.windowId, 'error'));
}

/**
 * Load the window {@link windowId} once: while its buffer is idle and its
 * account stands, hand {@link run} the target, a fresh cancel signal and the
 * account's token-refreshing caller; pass away with the window what the
 * instance has not answered yet. A window with no target and no signed-in
 * owner asks for nothing at all.
 */
export function useOneShotLoad(windowId: string, run: OneShotRun): void {
  const state = useAppState();
  const dispatch = useAppDispatch();
  const refresh = useRefreshDeps();
  const target = state.windows.windows.find((win) => win.id === windowId)?.ref.target ?? null;
  const ownerKey = loadKeyFor(state, windowId);
  const { load } = bufferFor(state, windowId);
  const inflightRef = useRef<AbortController | null>(null);

  useEffect(() => () => inflightRef.current?.abort(), []);
  useEffect(() => {
    if (target === null || ownerKey === null || load !== 'idle') {
      return;
    }
    const controller = new AbortController();
    inflightRef.current = controller;
    dispatch(loadAction(windowId, 'loading'));
    void run({
      withToken: async (call) => await withFreshToken(refresh, ownerKey, call),
      target,
      windowId,
      signal: controller.signal,
      dispatch,
    });
  }, [load, target, ownerKey, windowId, dispatch, refresh, run]);
}

/**
 * Run {@link run} for the targeted window {@link windowId} each time it is
 * asked to catch up (decision 21), with the same job its first load gets.
 */
export function useOneShotCatchUp(windowId: string, run: OneShotRun): void {
  const state = useAppState();
  const dispatch = useAppDispatch();
  const refresh = useRefreshDeps();
  const target = state.windows.windows.find((win) => win.id === windowId)?.ref.target ?? null;
  const ownerKey = loadKeyFor(state, windowId);
  useCatchUp(windowId, async (signal) => {
    if (target !== null && ownerKey !== null) {
      await run({
        withToken: async (call) => await withFreshToken(refresh, ownerKey, call),
        target,
        windowId,
        signal,
        dispatch,
      });
    }
  });
}
