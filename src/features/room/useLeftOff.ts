/**
 * The event the reader left off at (WFE-377): the room's `m.fully_read` marker
 * as it was when the window first showed the room. Reading the room moves the
 * marker; the "new since you were here" divider must stay where it was, even
 * when the log's lines remount (loading older events does that).
 */

import { useState } from 'react';

/** The marker {@link fullyRead} once the room is {@link synced}; null before, and the same marker for the life of the window. */
export function useLeftOff(fullyRead: string | null, synced: boolean): string | null {
  const [left, setLeft] = useState<{ readonly eventId: string | null } | null>(null);
  if (left === null && synced) {
    setLeft({ eventId: fullyRead });
  }
  return left?.eventId ?? null;
}
