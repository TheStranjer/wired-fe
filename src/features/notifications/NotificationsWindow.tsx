/**
 * The notifications window: the filter chips over the scrollback. The loader
 * is keyed by the query the window's filter sends: when that changes, the one
 * in flight is dropped, the scrollback emptied (`relist`) and a fresh loader
 * asks for the first page.
 */

import { type JSX, useEffect } from 'react';

import { FilterChips } from './FilterChips';
import styles from './NotificationsWindow.module.css';
import type { NotificationTypeQuery } from '../../api/endpoints/notificationFilter';
import { listNotifications } from '../../api/endpoints/notifications';
import { useT } from '../../i18n/I18nProvider';
import { UNFILTERED_KEY, listKeyOf, notificationsQueryFor } from '../../state/notificationFilter';
import { bufferFor } from '../../state/selectors';
import { useAppDispatch, useAppState } from '../../state/StateContext';
import { BufferView } from '../../views/BufferView';
import { useNotifications } from '../../views/useNotifications';

/** Keeps the window's buffer filled from the list {@link query} asks for. */
function NotificationLoader(props: {
  readonly windowId: string;
  readonly query: NotificationTypeQuery;
}): null {
  const { windowId, query } = props;
  useNotifications(
    windowId,
    async (session, page, signal) => await listNotifications(session, { ...query, page }, signal),
  );
  return null;
}

/** One notifications window, by id. */
export function NotificationsWindow({ windowId }: { readonly windowId: string }): JSX.Element {
  const state = useAppState();
  const dispatch = useAppDispatch();
  const label = useT()('features.notifications.log_label');
  const query = notificationsQueryFor(state, windowId);
  const listKey = listKeyOf(query);
  const held = bufferFor(state, windowId).listKey ?? UNFILTERED_KEY;
  useEffect(() => {
    if (held !== listKey) {
      dispatch({ type: 'relist', windowId, listKey });
    }
  }, [held, listKey, windowId, dispatch]);
  return (
    <div className={styles['window']}>
      <FilterChips windowId={windowId} />
      {held === listKey ? (
        <NotificationLoader key={listKey} query={query} windowId={windowId} />
      ) : null}
      <BufferView label={label} windowId={windowId} />
    </div>
  );
}
