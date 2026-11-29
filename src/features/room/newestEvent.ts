/**
 * The event a room window marks read (WFE-377): the newest event the
 * homeserver has confirmed. A local echo (a message still being sent, or one
 * that failed) has no event id the server knows, so it is never marked.
 */

import type { MatrixRoom } from '../../state/matrixSyncRoom';

/** The id of the newest timeline event the server has; null when the room has none. */
export function newestSentEventId(room: MatrixRoom): string | null {
  const { events, byId } = room.timeline;
  return events.findLast((id) => byId.get(id)?.state === 'sent') ?? null;
}
