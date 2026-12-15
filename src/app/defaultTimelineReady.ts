/**
 * When the default timeline can be chosen (WFE-502, decision 28): not before
 * the account's instance is detected, and — on a server with a Connected
 * timeline — not before its consent is known, or {@link CONSENT_WAIT_MS} have
 * passed since detection, when it counts as never chosen. Pure.
 */

import { hasFeature } from '../capabilities/capabilities';
import type { AppState } from '../state/appState';
import { consentOf } from '../state/connectedConsent';
import { capabilitiesFor } from '../state/selectors';

/** How long a Connected server's consent may take to arrive, once detection is in. */
export const CONSENT_WAIT_MS = 5000;

/** What time it is, and when the account's capabilities became known (both epoch milliseconds). */
export type ReadyClock = { readonly now: number; readonly since: number };

/** Whether {@link accountKey}'s default timeline can be chosen yet. */
export function readiness(
  state: AppState,
  accountKey: string,
  clock: ReadyClock,
): 'wait' | 'ready' {
  const capabilities = capabilitiesFor(state, accountKey);
  if (capabilities === null) {
    return 'wait';
  }
  if (
    !hasFeature(capabilities, 'connectedTimeline') ||
    consentOf(state, accountKey) !== undefined
  ) {
    return 'ready';
  }
  return clock.now - clock.since >= CONSENT_WAIT_MS ? 'ready' : 'wait';
}
