/** Builders for the Matrix line tests: timeline entries and rosters. */
import { applyMemberEvents, emptyMembers, type MatrixMembers } from '../../state/matrixMembers';
import type { TimelineEntry, TimelineEvent } from '../../state/matrixTimelineTypes';

/** The signed-in user of the tests. */
export const ME = '@lain:wired.example';

/** A roster where each of `names` (user id to display name) has joined. */
export function roster(names: Readonly<Record<string, string>>): MatrixMembers {
  return applyMemberEvents(
    emptyMembers(),
    Object.entries(names).map(([userId, displayname]) => ({
      type: 'm.room.member',
      state_key: userId,
      content: { membership: 'join', displayname },
    })),
  );
}

/** A message event `id` from `sender` with `content`. */
export function messageEvent(
  id: string,
  content: Readonly<Record<string, unknown>>,
  sender = ME,
): TimelineEvent {
  return { event_id: id, type: 'm.room.message', sender, origin_server_ts: 42, content };
}

/** The entry the timeline holds for `event`, already sent. */
export function sent(event: TimelineEvent): TimelineEntry {
  return { id: event.event_id, event, state: 'sent', txnId: null, failure: null, redacted: false };
}
