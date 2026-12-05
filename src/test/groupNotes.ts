/**
 * Notifications from distinct actors, for the grouping tests: each is one
 * actor, named by a single letter, doing one thing to one post.
 */
import { status, TEST_DATE } from './fixtures';
import { note } from './notificationCards';
import type { Notification } from '../api/schemas/notification';

/** The post the notifications are about unless a test says otherwise. */
const POST = status('q');

/**
 * Notification `n-<who>` of the raw `type` from `@<who>@m.example`, whose
 * display name is `who` in capitals, over {@link POST}; `extra` overrides wire fields.
 */
export function from(
  who: string,
  type = 'favourite',
  extra: Record<string, unknown> = {},
): Notification {
  const account = {
    ...status('a').account,
    id: `id-${who}`,
    username: who,
    acct: `${who}@m.example`,
    display_name: who.toUpperCase(),
    created_at: TEST_DATE,
  };
  return note(type, POST, { id: `n-${who}`, account, ...extra });
}
