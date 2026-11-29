/**
 * The account a Matrix sender stands for in a notification (WFE-381). A
 * notification names its actor as an {@link Account}; a Matrix user has no
 * profile on the fediverse backend, so this makes the smallest one: the user
 * id without its `@` is the handle (`lain:wired.example`), the name the room
 * shows is the display name, and every count and picture is empty. Pure.
 */
import type { Account } from '../api/schemas/account';

/** The handle a Matrix user id reads as: the id without its leading `@`. */
function handleOf(userId: string): string {
  return userId.startsWith('@') ? userId.slice(1) : userId;
}

/** The account standing for {@link userId}, shown as {@link displayName}, first seen at {@link seenAt}. */
export function matrixAccount(userId: string, displayName: string, seenAt: string): Account {
  const handle = handleOf(userId);
  return {
    id: userId,
    username: handle.replace(/:.*$/u, ''),
    acct: handle,
    fqn: handle,
    display_name: displayName,
    locked: false,
    bot: false,
    group: false,
    discoverable: null,
    created_at: seenAt,
    note: '',
    url: '',
    uri: null,
    avatar: '',
    avatar_static: '',
    header: '',
    header_static: '',
    followers_count: 0,
    following_count: 0,
    statuses_count: 0,
    last_status_at: null,
    emojis: [],
    fields: [],
    moved: null,
    pleroma: null,
  };
}
