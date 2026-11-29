/**
 * Which Matrix sync loops should run, and how a running set is brought to it
 * (WFE-362). One loop belongs to each signed-in, not expired account that has a
 * Matrix session (an identity on an instance with the `matrix` capability). A
 * loop carries a signature of the identity and homeserver it was started for,
 * so it is restarted only when those change, not when a token refresh swaps the
 * account record.
 */
import { type MatrixSession, matrixSessionFor } from '../matrix/session';
import type { AppState } from '../state/appState';
import type { RefreshDeps } from '../state/refreshSession';

/** A loop that is running: the signature it was started for, and how to stop it. */
export type RunningSync = { readonly signature: string; readonly stop: () => void };

/** A loop that should run: its session, and the signature of what the session is. */
export type WantedSync = { readonly signature: string; readonly session: MatrixSession };

/** The loops that should run, by account key. */
export function wantedSyncs(deps: RefreshDeps, state: AppState): ReadonlyMap<string, WantedSync> {
  const wanted = new Map<string, WantedSync>();
  for (const { key } of state.accounts) {
    const session = matrixSessionFor(deps, key);
    if (session !== null && !state.expired.has(key)) {
      const { userId, deviceId, baseUrl } = session;
      wanted.set(key, { signature: `${userId} ${deviceId} ${baseUrl}`, session });
    }
  }
  return wanted;
}

/**
 * Stops the loops of {@link running} that are no longer wanted or were started
 * for another signature, then starts a loop for every wanted account without
 * one. {@link start} returns the stop function of the loop it started.
 */
export function reconcileSyncs(
  running: Map<string, RunningSync>,
  wanted: ReadonlyMap<string, WantedSync>,
  start: (session: MatrixSession) => () => void,
): void {
  for (const [key, loop] of running) {
    if (wanted.get(key)?.signature !== loop.signature) {
      loop.stop();
      running.delete(key);
    }
  }
  for (const [key, { signature, session }] of wanted) {
    if (!running.has(key)) {
      running.set(key, { signature, stop: start(session) });
    }
  }
}

/** Stops every loop of {@link running} and forgets them. */
export function stopAllSyncs(running: Map<string, RunningSync>): void {
  for (const loop of running.values()) {
    loop.stop();
  }
  running.clear();
}
