/**
 * A saved profile reaching what is already on screen: every post, boost, quote
 * and notification of a scrollback or feed that shows the account takes its
 * new name and pictures. Accounts are matched by their profile `url`, the one
 * key that is the same through every instance's view of them; the id and
 * handle each view has stay its own. Pure.
 */

import type { Buffer, LineData } from './buffer';
import type { FeedItem } from './feedItem';
import type { Account } from '../api/schemas/account';
import type { Notification } from '../api/schemas/notification';
import type { Status } from '../api/schemas/status';

/** {@link shown} with the profile of {@link saved} when they are the same account. */
export function withProfile(shown: Account, saved: Account): Account {
  if (shown.url !== saved.url) {
    return shown;
  }
  return {
    ...shown,
    display_name: saved.display_name,
    locked: saved.locked,
    bot: saved.bot,
    discoverable: saved.discoverable,
    note: saved.note,
    fields: saved.fields,
    emojis: saved.emojis,
    avatar: saved.avatar,
    avatar_static: saved.avatar_static,
    header: saved.header,
    header_static: saved.header_static,
  };
}

/** The status, and what it boosts and quotes, under the saved profile. */
function statusWith(status: Status, saved: Account): Status {
  return {
    ...status,
    account: withProfile(status.account, saved),
    reblog: status.reblog === null ? null : statusWith(status.reblog, saved),
    quote: status.quote === null ? null : statusWith(status.quote, saved),
  };
}

/** The notification, actor and post, under the saved profile. */
function notificationWith(notification: Notification, saved: Account): Notification {
  return {
    ...notification,
    account: withProfile(notification.account, saved),
    status: notification.status === null ? null : statusWith(notification.status, saved),
  };
}

/** One line or feed item under the saved profile; a client message is as it was. */
function itemWith<T extends LineData | FeedItem>(item: T, saved: Account): T {
  if ('status' in item) {
    return { ...item, status: statusWith(item.status, saved) };
  }
  if ('notification' in item) {
    return { ...item, notification: notificationWith(item.notification, saved) };
  }
  return item;
}

/** The buffer with every showing of {@link saved} brought up to date. */
export function bufferWithProfile(buffer: Buffer, saved: Account): Buffer {
  const lines = buffer.lines.map((line) => itemWith(line, saved));
  if (buffer.feed === undefined) {
    return { ...buffer, lines };
  }
  const items = buffer.feed.items.map((item) => itemWith(item, saved));
  return { ...buffer, lines, feed: { ...buffer.feed, items } };
}
