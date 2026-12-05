/**
 * The reader's filters on a notification that only quotes its post (decision
 * 15): while the post is collapsed its words stay out of the sentence and the
 * excerpt, and the notice stands in their place.
 */
import type { JSX, ReactNode } from 'react';

import type { Notification } from '../api/schemas/notification';
import type { Status } from '../api/schemas/status';
import type { NotificationLineData } from '../state/buffer';
import { labelForStatus } from '../state/bufferSelection';
import { isCollapsed, lineVerdict } from '../state/filterContext';
import { shownKey } from '../state/filterState';
import { bufferFor, displayFor } from '../state/selectors';
import { useAppDispatch, useAppState } from '../state/StateContext';
import { FilteredNotice } from '../ui/FilteredNotice';

/** What a notification may say of its post. */
type Excerptable = {
  /** The notification, its post's words and files taken out while collapsed. */
  readonly notification: Notification;
  /** The notice to show; null when no filter warns about the post. */
  readonly notice: JSX.Element | null;
  readonly collapsed: boolean;
};

/** Props of {@link FilteredExcerpt}: the line, and how to draw what may be said. */
type FilteredExcerptProps = {
  readonly windowId: string;
  readonly line: NotificationLineData;
  readonly children: (shown: Excerptable) => ReactNode;
};

/** {@link notification} with nothing of its post {@link status} left to quote. */
function wordless(notification: Notification, status: Status): Notification {
  return { ...notification, status: { ...status, content: '', media_attachments: [] } };
}

/** The filtered view of the notification on a line. */
export function FilteredExcerpt(props: FilteredExcerptProps): ReactNode {
  const { windowId, line, children } = props;
  const state = useAppState();
  const dispatch = useAppDispatch();
  const { notification } = line;
  const { status } = notification;
  const verdict =
    status === null ? null : lineVerdict(state, windowId, { lineKey: line.key, status });
  if (status === null || verdict === null || verdict.titles.length === 0) {
    return children({ notification, notice: null, collapsed: false });
  }
  const collapsed = isCollapsed(state, verdict, status);
  const notice = (
    <FilteredNotice
      density={displayFor(state, windowId).density}
      label={labelForStatus(bufferFor(state, windowId), status.id) ?? ''}
      onToggle={() => {
        dispatch({ type: 'toggleFiltered', key: shownKey(status) });
      }}
      open={!collapsed}
      titles={verdict.titles}
    />
  );
  return children({
    notification: collapsed ? wordless(notification, status) : notification,
    notice,
    collapsed,
  });
}
