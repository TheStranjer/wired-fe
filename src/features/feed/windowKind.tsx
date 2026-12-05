/**
 * The `feed` window kind (decision 14): a saved feed's merged stream — every
 * source of the feed, each read as its own account, newest first — its pages
 * pulled by ./useFeed and its lines drawn by the shared scrollback
 * (src/views/BufferView). The ref's target is the feed's id and its title the
 * feed's name (`~main`); the topic line adds `, posting as @handle` while a
 * posting account resolves (WFE-285). A feed window belongs to no account, so
 * plain text typed in it posts as the feed's posting account
 * (src/state/postAccountless): the feed's default, the global one, the only
 * account, or the one the reader picks in the account picker (WFE-284). It
 * keeps the reading place of its sources and its own, and can be taken to a
 * place of a home it merges (decision 22).
 */

import type { JSX } from 'react';

import { useFeed } from './useFeed';
import { useUndrawnFeedCatchUp } from './useFeedCatchUp';
import { useFeedReadingPlace } from './useFeedReadingPlace';
import { useT } from '../../i18n/I18nProvider';
import { t } from '../../i18n/translate';
import { feedEntryMark } from '../../state/feedReadingPlace';
import { postAccountless } from '../../state/postAccountless';
import { postingAccount } from '../../state/postingAccount';
import type { WindowKindDefinition } from '../../state/windowKind';
import { BufferView } from '../../views/BufferView';

/** One feed window's lines, kept full by the feed's sources. */
function FeedLines({ windowId }: { readonly windowId: string }): JSX.Element {
  useFeed(windowId);
  const label = useT()('features.feed.log_label');
  const tracking = useFeedReadingPlace(windowId);
  return (
    <BufferView label={label} markOf={feedEntryMark} tracking={tracking} windowId={windowId} />
  );
}

/** The feed window; keyed, so no window inherits another's reading place work. */
function FeedWindow({ windowId }: { readonly windowId: string }): JSX.Element {
  return <FeedLines key={windowId} windowId={windowId} />;
}

/** The feed window's catch-up while no pane draws it. */
function FeedCatchUp({ windowId }: { readonly windowId: string }): null {
  useUndrawnFeedCatchUp(windowId);
  return null;
}

/** The self-registered definition src/app/windowKinds.ts collects. */
export const windowKind: WindowKindDefinition = {
  kind: 'feed',
  topic: (window, state) => {
    const posting = postingAccount(state, window);
    return posting === null
      ? window.title
      : t('features.feed.topic_posting', {
          title: window.title,
          handle: posting.account.handle,
        });
  },
  Component: FeedWindow,
  CatchUp: FeedCatchUp,
  onPost: postAccountless,
};
