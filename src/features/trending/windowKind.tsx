/**
 * The `trending` window kind (WFE-496, decisions 13 and 28): the posts
 * trending on one account's server, their pages pulled by the shared loader
 * and drawn by the shared scrollback (src/views/TimelineWindow). The list is
 * ranked, not chronological, so a catch-up reads the first page again and
 * builds no cursor from a post; the buffer skips the posts it already shows.
 * No stream carries it. Plain text typed here posts as the window's account
 * and is only confirmed.
 */

import type { JSX } from 'react';

import { trendingStatuses } from '../../api/endpoints/trends';
import { useT } from '../../i18n/I18nProvider';
import { t } from '../../i18n/translate';
import { postAsWindowAccount } from '../../state/postAsWindowAccount';
import type { WindowKindDefinition } from '../../state/windowKind';
import { TimelineCatchUp, TimelineWindow } from '../../views/TimelineWindow';
import type { FetchPage } from '../../views/useTimeline';

/** One page of the posts trending on the window account's server. */
const fetchTrendingPage: FetchPage = async (session, page, signal) =>
  await trendingStatuses(session, page, signal);

/** The trending window: its buffer's lines, kept full by the ranked list. */
function TrendingWindow({ windowId }: { readonly windowId: string }): JSX.Element {
  const label = useT()('features.trending.log_label');
  return (
    <TimelineWindow fetchPage={fetchTrendingPage} label={label} newestOnly windowId={windowId} />
  );
}

/** The trending window's catch-up while no pane draws it. */
function TrendingCatchUp({ windowId }: { readonly windowId: string }): JSX.Element {
  return <TimelineCatchUp fetchPage={fetchTrendingPage} newestOnly windowId={windowId} />;
}

/** The self-registered definition src/app/windowKinds.ts collects. */
export const windowKind: WindowKindDefinition = {
  kind: 'trending',
  topic: () => t('features.trending.topic'),
  Component: TrendingWindow,
  CatchUp: TrendingCatchUp,
  onPost: postAsWindowAccount,
};
