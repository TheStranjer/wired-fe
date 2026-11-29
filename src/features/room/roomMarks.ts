/**
 * What a room's timeline says about its edges (WFE-370): whether events were
 * skipped before the newest run (the gap marker), whether the first event of
 * the room is held (the beginning-of-room line), and the id of the oldest
 * event, which keys the log's lines so the scrollback keeps its place when
 * older events arrive above it (src/ui/Scrollback watches the first key).
 */

import type { MatrixRoom } from '../../state/matrixSyncRoom';

/** The edges of a timeline. */
export type RoomMarks = {
  readonly gap: boolean;
  readonly beginning: boolean;
  /** The oldest event's id; the empty string when there is none. */
  readonly oldest: string;
};

/** The marks of {@link room}'s timeline; a room not synced yet has none. */
export function roomMarks(room: MatrixRoom | null): RoomMarks {
  const timeline = room?.timeline;
  return {
    gap: (timeline?.gapBefore ?? null) !== null,
    beginning: (timeline?.events.length ?? 0) > 0 && timeline?.backToken === null,
    oldest: timeline?.events[0] ?? '',
  };
}
