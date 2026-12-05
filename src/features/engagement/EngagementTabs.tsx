/**
 * The tab row of an engagement window (WFE-458): Favourites, Boosts and, where
 * the backend has them, Reactions. A click moves the window to that list, as
 * `/who boosts` typed there does (decision 6).
 */

import type { JSX } from 'react';

import styles from './EngagementWindow.module.css';
import { useT } from '../../i18n/I18nProvider';
import type { MessageKey } from '../../i18n/messages';
import type { EngagementTab } from '../../lib/engagementTab';
import { engagementStep } from '../../state/engagementWindow';
import { useAppDispatch } from '../../state/StateContext';
import type { WindowState } from '../../windows/model';

/** The catalog key of each tab's words. */
const TAB_LABELS: Readonly<Record<EngagementTab, MessageKey>> = {
  favourites: 'features.engagement.tab_favourites',
  boosts: 'features.engagement.tab_boosts',
  reactions: 'features.engagement.tab_reactions',
};

/** Props of {@link EngagementTabs}. */
type TabsProps = {
  readonly win: WindowState;
  readonly current: EngagementTab;
  /** The id of the panel the tabs control; each tab's id starts with it. */
  readonly panelId: string;
  /** Whether the Reactions tab is offered. */
  readonly reactions: boolean;
};

/** The tab row of the window {@link props.win}. */
export function EngagementTabs(props: TabsProps): JSX.Element {
  const { win, current, panelId, reactions } = props;
  const dispatch = useAppDispatch();
  const t = useT();
  const tabs: readonly EngagementTab[] = reactions
    ? ['favourites', 'boosts', 'reactions']
    : ['favourites', 'boosts'];
  return (
    <div aria-label={t('features.engagement.tabs_label')} className={styles['tabs']} role="tablist">
      {tabs.map((tab) => (
        <button
          aria-controls={panelId}
          aria-selected={tab === current}
          className={styles['tab']}
          id={`${panelId}-${tab}`}
          key={tab}
          onClick={() => {
            for (const action of engagementStep(win, tab)) {
              dispatch({ type: 'windows', action });
            }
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
