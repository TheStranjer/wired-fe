/**
 * The `bookmarks` window kind (WFE-464, decision 13): one account's bookmarked
 * posts, newest bookmark at the bottom, its pages pulled by the shared loader
 * and drawn by the shared scrollback (src/views/TimelineWindow). Paging
 * follows the `Link` header alone, whose ids are bookmark ids, so a catch-up
 * reads the newest page and builds no cursor. No stream carries bookmarks:
 * the reader's own toggles move the lines (src/state/bufferBroadcast). Plain
 * text typed here posts as the window's account and is only confirmed, since
 * a new post is no bookmark.
 */

import type { JSX } from 'react';

import { bookmarks } from '../../api/endpoints/timelines';
import { useT } from '../../i18n/I18nProvider';
import { t } from '../../i18n/translate';
import { postAsWindowAccount } from '../../state/postAsWindowAccount';
import type { WindowKindDefinition } from '../../state/windowKind';
import { TimelineCatchUp, TimelineWindow } from '../../views/TimelineWindow';
import type { FetchPage } from '../../views/useTimeline';

/** One page of the window account's bookmarks. */
const fetchBookmarksPage: FetchPage = async (session, page, signal) =>
  await bookmarks(session, page, signal);

/** The bookmarks window: its buffer's lines, kept full by the bookmark list. */
function BookmarksWindow({ windowId }: { readonly windowId: string }): JSX.Element {
  const label = useT()('features.bookmarks.log_label');
  return (
    <TimelineWindow fetchPage={fetchBookmarksPage} label={label} newestOnly windowId={windowId} />
  );
}

/** The bookmarks window's catch-up while no pane draws it. */
function BookmarksCatchUp({ windowId }: { readonly windowId: string }): JSX.Element {
  return <TimelineCatchUp fetchPage={fetchBookmarksPage} newestOnly windowId={windowId} />;
}

/** The self-registered definition src/app/windowKinds.ts collects. */
export const windowKind: WindowKindDefinition = {
  kind: 'bookmarks',
  topic: () => t('features.bookmarks.topic'),
  Component: BookmarksWindow,
  CatchUp: BookmarksCatchUp,
  onPost: postAsWindowAccount,
};
