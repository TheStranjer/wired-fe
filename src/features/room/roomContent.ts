/**
 * What a room window's log draws from the room (WFE-377): its lines, whether
 * events were skipped, the marker the reader left off at and who has seen
 * their last message. A room `/sync` has not delivered yet has no lines.
 */

import { roomItems } from './roomItems';
import type { RoomLinesProps } from './RoomLines';
import { seenBy } from './seenBy';
import type { MatrixRoom } from '../../state/matrixSyncRoom';

/** The parts of {@link RoomLinesProps} that come from the room. */
export type RoomContent = Pick<RoomLinesProps, 'items' | 'gap' | 'fullyRead' | 'seen'>;

/** The content of a room that has not been synced. */
const NOT_SYNCED: RoomContent = { items: null, gap: false, fullyRead: null, seen: null };

/** The content of {@link room} for the user {@link me}; {@link NOT_SYNCED} for no room. */
export function roomContent(room: MatrixRoom | null, me: string): RoomContent {
  if (room === null) {
    return NOT_SYNCED;
  }
  const items = roomItems(room, me);
  return {
    items,
    gap: room.timeline.gapBefore !== null,
    fullyRead: room.fullyRead,
    seen: seenBy(room, items, me),
  };
}
