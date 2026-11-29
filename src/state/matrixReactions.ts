/**
 * Matrix reactions (WFE-386, client-server API `event_annotations`): the
 * `m.reaction` events of a room's timeline counted per target event and key.
 * A reaction event is not a line of its own; the line it points at shows it.
 * One user counts once per key (a second `m.reaction` of the same key is
 * ignored), and a redacted reaction no longer counts. The server's bundled
 * aggregations are not trusted: the timeline's events are what is counted.
 * Pure; nothing here renders or sends.
 */
import type { MatrixTimeline, TimelineEntry, TimelineEvent } from './matrixTimelineTypes';
import { isRecord } from '../lib/guards';

/** The relation type that makes an `m.reaction` an annotation. */
const ANNOTATION = 'm.annotation';

/** One key (an emoji) on one event: how many users sent it, who, and the viewer's own reaction event. */
export type MatrixReaction = {
  /** The emoji, exactly as the reactions carried it. */
  readonly key: string;
  readonly count: number;
  /** The user ids that reacted, in the order their reactions arrived. */
  readonly userIds: readonly string[];
  /** The event id of the viewer's own reaction; null when the viewer has not reacted. */
  readonly ownEventId: string | null;
};

/** The event a reaction points at and the key it sends. */
type Annotation = { readonly target: string; readonly key: string };

/** What {@link event} annotates, or null when it is no well-formed `m.reaction`. */
function annotationOf(event: TimelineEvent): Annotation | null {
  const relation = event.content['m.relates_to'];
  if (event.type !== 'm.reaction' || !isRecord(relation) || relation['rel_type'] !== ANNOTATION) {
    return null;
  }
  const target = relation['event_id'];
  const key = relation['key'];
  return typeof target === 'string' && typeof key === 'string' && key !== ''
    ? { target, key }
    : null;
}

/** {@link reaction} with the reaction of {@link userId} (event {@link eventId}) added. */
function withUser(
  reaction: MatrixReaction | undefined,
  key: string,
  vote: { readonly userId: string; readonly eventId: string; readonly mine: boolean },
): MatrixReaction {
  const { userId, eventId, mine } = vote;
  const before = reaction ?? { key, count: 0, userIds: [], ownEventId: null };
  return {
    key,
    count: before.count + 1,
    userIds: [...before.userIds, userId],
    ownEventId: mine ? eventId : before.ownEventId,
  };
}

/** The reactions counted so far: target event id, then key. */
type Tally = Map<string, Map<string, MatrixReaction>>;

/** Counts {@link entry} into {@link tally} when it is a live reaction its sender has not already sent. */
function count(tally: Tally, entry: TimelineEntry, me: string): void {
  const found = entry.redacted ? null : annotationOf(entry.event);
  if (found === null) {
    return;
  }
  const keys = tally.get(found.target) ?? new Map<string, MatrixReaction>();
  const before = keys.get(found.key);
  const { sender, event_id: eventId } = entry.event;
  if (before?.userIds.includes(sender) !== true) {
    keys.set(
      found.key,
      withUser(before, found.key, { userId: sender, eventId, mine: sender === me }),
    );
  }
  tally.set(found.target, keys);
}

/**
 * The reactions of every event of {@link timeline}, by the id of the event
 * they are on, each event's reactions in the order their keys first appeared.
 * {@link me} is the viewer's Matrix user id: their reaction's event id is each
 * reaction's `ownEventId`.
 */
export function reactionsByEvent(
  timeline: MatrixTimeline,
  me: string,
): ReadonlyMap<string, readonly MatrixReaction[]> {
  const tally: Tally = new Map();
  const entries = timeline.events.map((id) => timeline.byId.get(id)).filter((e) => e !== undefined);
  for (const entry of entries) {
    count(tally, entry, me);
  }
  return new Map([...tally].map(([target, keys]) => [target, [...keys.values()]]));
}

/** The viewer's own reaction event on {@link key} among {@link reactions}, or null. */
export function ownReactionId(
  reactions: readonly MatrixReaction[] | undefined,
  key: string,
): string | null {
  return reactions?.find((reaction) => reaction.key === key)?.ownEventId ?? null;
}
