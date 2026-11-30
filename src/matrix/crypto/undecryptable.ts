/**
 * The encrypted events of each room that could not be decrypted yet (WFE-389),
 * kept per account so that a room key arriving later can retry just the events
 * its Megolm session covers. Events leave the set when they decrypt. A room
 * keeps the newest {@link MAX_HELD} of them, the size of a timeline.
 */
import { sessionIdOf } from './decrypt';
import { MAX_TIMELINE_EVENTS, type TimelineEvent } from '../../state/matrixTimelineTypes';

/** The most undecryptable events held for one room. */
const MAX_HELD = MAX_TIMELINE_EVENTS;

/** One room of one account. */
export type RoomScope = { readonly accountKey: string; readonly roomId: string };

/** The events of every room, by account key plus room id, then event id (oldest held first). */
const HELD = new Map<string, Map<string, TimelineEvent>>();

/** The key of {@link scope} in {@link HELD}. */
function keyOf(scope: RoomScope): string {
  return JSON.stringify([scope.accountKey, scope.roomId]);
}

/** Holds {@link event} as one that waits for a key. */
function remember(scope: RoomScope, event: TimelineEvent): void {
  const room = HELD.get(keyOf(scope)) ?? new Map<string, TimelineEvent>();
  HELD.set(keyOf(scope), room);
  room.delete(event.event_id);
  room.set(event.event_id, event);
  for (const id of [...room.keys()].slice(0, Math.max(0, room.size - MAX_HELD))) {
    room.delete(id);
  }
}

/**
 * Records what became of {@link original} (the event as it arrived) in
 * {@link scope}: held when {@link result} still has no clear form, dropped
 * from the set when it has one.
 */
export function track(scope: RoomScope, original: TimelineEvent, result: TimelineEvent): void {
  if (result.utd === undefined) {
    HELD.get(keyOf(scope))?.delete(original.event_id);
  } else {
    remember(scope, original);
  }
}

/** The events of {@link scope} held for the Megolm session {@link sessionId}. */
export function waitingFor(scope: RoomScope, sessionId: string): readonly TimelineEvent[] {
  const room = HELD.get(keyOf(scope));
  return [...(room?.values() ?? [])].filter((event) => sessionIdOf(event) === sessionId);
}

/** The ids of the rooms of {@link accountKey} that hold undecryptable events. */
export function heldRooms(accountKey: string): readonly string[] {
  const rooms: string[] = [];
  for (const [key, events] of HELD) {
    const [account, roomId] = JSON.parse(key) as readonly [string, string];
    if (account === accountKey && events.size > 0) {
      rooms.push(roomId);
    }
  }
  return rooms;
}
