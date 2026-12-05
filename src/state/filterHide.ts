/**
 * The `hide` action of a server filter (decision 15): what it matches never
 * reaches a scrollback, so it gets no line, no label and no unread mark. An
 * edit that now matches one takes the post away.
 */

import type { BufferAction } from './bufferActions';
import type { FeedItem } from './feedItem';
import { isHidden } from './filterMatch';

/** Whether a feed item's post, or its notification's, is hidden. */
function hiddenItem(item: FeedItem): boolean {
  return isHidden(item.kind === 'post' ? item.status : item.notification.status);
}

/** {@link action} without what a server filter hides. */
export function withoutHidden(action: BufferAction): BufferAction {
  if (action.type === 'statuses') {
    return { ...action, statuses: action.statuses.filter((status) => !isHidden(status)) };
  }
  if (action.type === 'notifications') {
    const notifications = action.notifications.filter((one) => !isHidden(one.status));
    return { ...action, notifications };
  }
  if (action.type === 'feed' || action.type === 'feedLive') {
    return { ...action, items: action.items.filter((item) => !hiddenItem(item)) };
  }
  if (action.type === 'statusUpdated' && isHidden(action.status)) {
    return { type: 'statusDeleted', id: action.status.id };
  }
  return action;
}
