/**
 * The `connected` window kind (WFE-492, decisions 13 and 28): one account's
 * Connected timeline, its pages pulled by the shared loader and drawn by the
 * shared scrollback (src/views/TimelineWindow). The feed is ranked, not
 * chronological, so a catch-up reads the newest page (a fresh ranking) and
 * builds no cursor from a post; the buffer skips the posts it already shows.
 * An older page whose ranking snapshot expired is read again from the top.
 * No stream carries the feed. Plain text typed here posts as the window's
 * account and is only confirmed. For a learning account the window measures
 * what is read and opened (./useImpressions).
 */

import type { JSX } from 'react';

import { useImpressions } from './useImpressions';
import { connectedTimeline, isSnapshotExpired } from '../../api/endpoints/connected';
import { useT } from '../../i18n/I18nProvider';
import { t } from '../../i18n/translate';
import { postAsWindowAccount } from '../../state/postAsWindowAccount';
import { windowAccountKey } from '../../state/selectors';
import { useAppState } from '../../state/StateContext';
import type { WindowKindDefinition } from '../../state/windowKind';
import { ImpressionContext } from '../../views/ImpressionContext';
import { TimelineCatchUp, TimelineWindow } from '../../views/TimelineWindow';
import type { FetchPage } from '../../views/useTimeline';

/** One page of the Connected timeline; an older page whose ranking snapshot expired is read again from the top. */
export const fetchConnectedPage: FetchPage = async (session, page, signal) => {
  const answer = await connectedTimeline(session, page, signal);
  if (answer.ok || page?.cursor === undefined || !isSnapshotExpired(answer.error)) {
    return answer;
  }
  return await connectedTimeline(
    session,
    page.limit === undefined ? undefined : { limit: page.limit },
    signal,
  );
};

/** The Connected window: its buffer's lines, kept full by the ranked feed. */
function ConnectedWindow({ windowId }: { readonly windowId: string }): JSX.Element {
  const label = useT()('features.connected.log_label');
  const accountKey = String(windowAccountKey(useAppState(), windowId));
  const { tracking, opened } = useImpressions(accountKey);
  return (
    <ImpressionContext value={tracking === undefined ? null : opened}>
      <TimelineWindow
        fetchPage={fetchConnectedPage}
        label={label}
        newestOnly
        tracking={tracking}
        windowId={windowId}
      />
    </ImpressionContext>
  );
}

/** A window of its own per id, so a pane that swaps windows never mixes their impressions. */
function KeyedConnectedWindow({ windowId }: { readonly windowId: string }): JSX.Element {
  return <ConnectedWindow key={windowId} windowId={windowId} />;
}

/** The Connected window's catch-up while no pane draws it. */
function ConnectedCatchUp({ windowId }: { readonly windowId: string }): JSX.Element {
  return <TimelineCatchUp fetchPage={fetchConnectedPage} newestOnly windowId={windowId} />;
}

/** The self-registered definition src/app/windowKinds.ts collects. */
export const windowKind: WindowKindDefinition = {
  kind: 'connected',
  topic: () => t('features.connected.topic'),
  Component: KeyedConnectedWindow,
  CatchUp: ConnectedCatchUp,
  onPost: postAsWindowAccount,
};
