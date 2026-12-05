/**
 * The filter chips at the top of a notifications window: a toolbar of toggle
 * buttons, one pressed. A click makes the window the active one and runs
 * `/notifications <filter>`, as typing it would (decision 6).
 */

import type { JSX } from 'react';

import styles from './FilterChips.module.css';
import { useT } from '../../i18n/I18nProvider';
import type { MessageKey } from '../../i18n/messages';
import type { NotificationFilter } from '../../lib/notificationFilter';
import { notificationFilterOf, notificationFiltersFor } from '../../state/notificationFilter';
import { useAppDispatch, useAppState } from '../../state/StateContext';
import { usePostActions } from '../../views/PostActionsContext';

/** The catalog key of each chip's label. */
const FILTER_LABELS: Readonly<Record<NotificationFilter, MessageKey>> = {
  all: 'features.notifications.filter.all',
  mentions: 'features.notifications.filter.mentions',
  boosts: 'features.notifications.filter.boosts',
  favourites: 'features.notifications.filter.favourites',
  follows: 'features.notifications.filter.follows',
  polls: 'features.notifications.filter.polls',
  reactions: 'features.notifications.filter.reactions',
};

/** The chip row of window {@link windowId}. */
export function FilterChips({ windowId }: { readonly windowId: string }): JSX.Element {
  const state = useAppState();
  const dispatch = useAppDispatch();
  const { run } = usePostActions();
  const t = useT();
  const pressed = notificationFilterOf(state, windowId);
  const choose = (filter: NotificationFilter): void => {
    dispatch({ type: 'windows', action: { type: 'activate', id: windowId } });
    // React flushes the activation first, so the runner sees this window active.
    queueMicrotask(() => {
      run({ line: `/notifications ${filter}`, prefill: false });
    });
  };
  return (
    <div
      aria-label={t('features.notifications.filters_label')}
      className={styles['chips']}
      role="toolbar"
    >
      {notificationFiltersFor(state, windowId).map((filter) => (
        <button
          aria-pressed={filter === pressed}
          className={styles['chip']}
          key={filter}
          onClick={() => {
            choose(filter);
          }}
          type="button"
        >
          {t(FILTER_LABELS[filter])}
        </button>
      ))}
    </div>
  );
}
