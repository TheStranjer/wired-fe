/**
 * The fallback rule of the default timeline (decision 28): a choice the
 * account cannot show, or no choice at all, means home. Pure.
 */
import type { ConnectedConsent } from '../api/schemas/connectedPreferences';
import type { DefaultTimeline } from '../api/schemas/sharedSettings';
import { type Capabilities, hasFeature } from '../capabilities/capabilities';

/** Whether an account of {@link capabilities} and {@link consent} can show {@link timeline}. */
function canShow(
  timeline: DefaultTimeline,
  capabilities: Capabilities,
  consent: ConnectedConsent | null | undefined,
): boolean {
  switch (timeline) {
    case 'connected':
      return hasFeature(capabilities, 'connectedTimeline') && consent !== 'off';
    case 'trending':
      return hasFeature(capabilities, 'trends');
    case 'home':
    case 'local':
    case 'federated':
      return true;
  }
}

/** The timeline to start on: {@link chosen} when the account can show it, else home. */
export function effectiveDefault(
  chosen: DefaultTimeline | null,
  capabilities: Capabilities,
  consent: ConnectedConsent | null | undefined,
): DefaultTimeline {
  return chosen !== null && canShow(chosen, capabilities, consent) ? chosen : 'home';
}
