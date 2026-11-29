/**
 * The topic line of a room window (WFE-367): the room's topic as plain text,
 * led by a lock mark when the room is encrypted. A room with neither has an
 * empty line; so has one `/sync` has not delivered yet.
 */

import { t } from '../../i18n/translate';
import { isEncrypted, topic } from '../../state/matrixRoomInfo';
import type { MatrixRoom } from '../../state/matrixSyncRoom';

/** The topic line for {@link room}, which is null before `/sync` delivers it. */
export function roomTopic(room: MatrixRoom | null): string {
  if (room === null) {
    return '';
  }
  const text = (topic(room.state) ?? '').replaceAll(/\s+/g, ' ').trim();
  if (!isEncrypted(room.state)) {
    return text;
  }
  return text === ''
    ? t('features.room.encrypted')
    : t('features.room.encrypted_topic', { topic: text });
}
