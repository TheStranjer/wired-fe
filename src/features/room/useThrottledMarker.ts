/**
 * Sends a room's read markers at most once every {@link MARKER_INTERVAL_MS}
 * (WFE-377). The newest event to mark goes out at once when the last send is
 * old enough; otherwise it waits for the interval to pass, and a newer event
 * arriving meanwhile takes its place. An event already sent is not sent
 * again, and one whose send failed is tried again when it next comes up.
 */

import { useEffect, useRef } from 'react';

/** The shortest time between two sends for one room, in milliseconds. */
export const MARKER_INTERVAL_MS = 2000;

/** What was sent last: when, and for which event. */
type Sent = { readonly at: number; readonly eventId: string | null };

/**
 * Calls {@link send} for {@link eventId} (null for nothing to mark), spaced by
 * {@link MARKER_INTERVAL_MS}; {@link send} says whether it went through.
 */
export function useThrottledMarker(
  eventId: string | null,
  send: (eventId: string) => Promise<boolean>,
): void {
  const sentRef = useRef<Sent>({ at: Number.NEGATIVE_INFINITY, eventId: null });
  useEffect(() => {
    if (eventId === null || eventId === sentRef.current.eventId) {
      return undefined;
    }
    const fire = (): void => {
      sentRef.current = { at: Date.now(), eventId };
      void send(eventId).then((ok) => {
        if (!ok) {
          sentRef.current = { at: sentRef.current.at, eventId: null };
        }
      });
    };
    const wait = sentRef.current.at + MARKER_INTERVAL_MS - Date.now();
    if (wait <= 0) {
      fire();
      return undefined;
    }
    const timer = setTimeout(fire, wait);
    return () => {
      clearTimeout(timer);
    };
  }, [eventId, send]);
}
