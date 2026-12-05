/**
 * The engagement window (decision 13, WFE-458): the tabs over the list of the
 * tab the window's ref names. The list is keyed by the window, so a pane moved
 * to another list starts that list's loader afresh. Reactions are offered only
 * where the window's account has the `emojiReactions` capability.
 */

import { type JSX, useId } from 'react';

import { AccountList } from './AccountList';
import { EngagementTabs } from './EngagementTabs';
import styles from './EngagementWindow.module.css';
import { ReactionList } from './ReactionList';
import { hasFeature } from '../../capabilities/capabilities';
import { capabilitiesFor } from '../../state/selectors';
import { useAppState } from '../../state/StateContext';

/** The engagement window {@link props.windowId}. */
export function EngagementWindow(props: { readonly windowId: string }): JSX.Element | null {
  const { windowId } = props;
  const state = useAppState();
  const panelId = useId();
  const win = state.windows.windows.find((candidate) => candidate.id === windowId);
  if (win === undefined) {
    return null;
  }
  const tab = win.ref.tab ?? 'favourites';
  const capabilities = capabilitiesFor(state, win.ref.accountKey);
  const reactions = capabilities !== null && hasFeature(capabilities, 'emojiReactions');
  const list = { windowId, target: win.ref.target ?? '', title: win.title };
  return (
    <div className={styles['window']}>
      <EngagementTabs current={tab} panelId={panelId} reactions={reactions} win={win} />
      <div
        aria-labelledby={`${panelId}-${tab}`}
        className={styles['panel']}
        id={panelId}
        role="tabpanel"
      >
        {tab === 'reactions' ? (
          <ReactionList key={windowId} {...list} />
        ) : (
          <AccountList key={windowId} {...list} tab={tab} />
        )}
      </div>
    </div>
  );
}
