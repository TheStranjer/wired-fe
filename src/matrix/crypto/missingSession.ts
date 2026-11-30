/**
 * Who hears that an encrypted event could not be read for want of its Megolm
 * session (WFE-398): the key backup restore (./restoreTrigger) fetches that one
 * session from the backup. The decryptor (./decryptRoom) calls
 * {@link reportMissing} for each event that stays unreadable with the reason
 * `waiting_key`. A listener that throws is skipped, so one broken subscriber
 * never stops the others.
 */
import { sessionIdOf } from './decrypt';
import type { RoomScope } from './undecryptable';
import type { TimelineEvent } from '../../state/matrixTimelineTypes';

/** Hears that the session {@link sessionId} of a room is missing. */
type Listener = (scope: RoomScope, sessionId: string) => void;

/** Who hears of missing sessions. */
const LISTENERS = new Set<Listener>();

/** Calls {@link listener} for each session found missing; the returned function stops it. */
export function onMissingSession(listener: Listener): () => void {
  LISTENERS.add(listener);
  return () => {
    LISTENERS.delete(listener);
  };
}

/** Tells the listeners when {@link result}, an event of {@link scope} the decryptor worked on, waits for its session's key. */
export function reportMissing(scope: RoomScope, result: TimelineEvent): void {
  const sessionId = sessionIdOf(result);
  if (result.utd !== 'waiting_key' || sessionId === null) {
    return;
  }
  for (const listener of LISTENERS) {
    try {
      listener(scope, sessionId);
    } catch {
      // A broken listener must not stop the ones after it.
    }
  }
}
