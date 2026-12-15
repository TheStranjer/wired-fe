/**
 * What the connected window measures for an account whose consent is
 * `learning` (decision 28): which posts are at least half on screen, for how
 * long, and what the reader opened from them. For any other account it does
 * nothing: no entries are marked and no timer runs.
 */

import { useRef, useState } from 'react';

import { useSampling, useUploads } from './impressionTimers';
import { consentOf } from '../../state/connectedConsent';
import { createImpressionTracker, type OpenKind } from '../../state/impressionTracker';
import { accountByKey } from '../../state/selectors';
import { useAppState } from '../../state/StateContext';
import { HALF_ENTRY_VIEW } from '../../ui/halfEntryView';
import type { ScrollHandle, ScrollTracking } from '../../ui/useScrollTracking';

/** What the connected window hands its scrollback and its posts; tracking is undefined unless the account is learning. */
export type ConnectedImpressions = {
  readonly tracking: ScrollTracking | undefined;
  readonly opened: (statusId: string, kind: OpenKind) => void;
};

/** What an account that is not learning gets. */
const INACTIVE: ConnectedImpressions = { tracking: undefined, opened: () => undefined };

/** The impressions of one mounted Connected window of {@link accountKey}. */
export function useImpressions(accountKey: string): ConnectedImpressions {
  const state = useAppState();
  const learner =
    consentOf(state, accountKey) === 'learning' ? accountByKey(state, accountKey) : null;
  const [tracker] = useState(createImpressionTracker);
  const onSeen = useSampling(tracker, learner !== null, state.tabAttended);
  useUploads(tracker, learner);
  const handleRef = useRef<ScrollHandle>(null);
  if (learner === null) {
    return INACTIVE;
  }
  return { tracking: { handle: handleRef, view: HALF_ENTRY_VIEW, onSeen }, opened: tracker.opened };
}
