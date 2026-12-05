/**
 * The tab row under a profile's whois block. A click makes the window the
 * active one and runs `/whois <tab>`, as typing it would (decision 6).
 */

import type { JSX } from 'react';

import styles from './ProfileTabs.module.css';
import { useT } from '../../i18n/I18nProvider';
import type { MessageKey } from '../../i18n/messages';
import { PROFILE_TABS, type ProfileTab } from '../../lib/profileTab';
import { useAppDispatch } from '../../state/StateContext';
import { usePostActions } from '../../views/PostActionsContext';

/** The catalog key of each tab's label. */
const TAB_LABELS: Readonly<Record<ProfileTab, MessageKey>> = {
  posts: 'features.profile.tab.posts',
  replies: 'features.profile.tab.replies',
  media: 'features.profile.tab.media',
};

/** The tab row of window {@link windowId}, with {@link selected} marked. */
export function ProfileTabs(props: {
  readonly windowId: string;
  readonly selected: ProfileTab;
}): JSX.Element {
  const { windowId, selected } = props;
  const dispatch = useAppDispatch();
  const { run } = usePostActions();
  const t = useT();
  const choose = (tab: ProfileTab): void => {
    dispatch({ type: 'windows', action: { type: 'activate', id: windowId } });
    // React flushes the activation first, so the runner sees this window active.
    queueMicrotask(() => {
      run({ line: `/whois ${tab}`, prefill: false });
    });
  };
  return (
    <div aria-label={t('features.profile.tabs_label')} className={styles['tabs']} role="tablist">
      {PROFILE_TABS.map((tab) => (
        <button
          aria-selected={tab === selected}
          className={styles['tab']}
          key={tab}
          onClick={() => {
            choose(tab);
          }}
          role="tab"
          type="button"
        >
          {t(TAB_LABELS[tab])}
        </button>
      ))}
    </div>
  );
}
