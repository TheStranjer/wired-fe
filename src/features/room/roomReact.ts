/**
 * A click on a reaction chip of a room window (WFE-386): toggles the reader's
 * own reaction through the account of the window, sending `m.reaction` or
 * redacting the reader's own. An encrypted room is refused, as sending text is,
 * until the encrypted path exists. Resolves to the error to show, or null.
 */

import { describeApiError } from '../../api/errors';
import { toggleReaction } from '../../api/matrix/reactions';
import { t } from '../../i18n/translate';
import type { AppState } from '../../state/appState';
import { isEncrypted } from '../../state/matrixRoomInfo';
import { matrixMediaSession, roomOf } from '../../state/roomWindow';
import type { ClickedReaction } from '../../views/MatrixReactions';
import type { WindowState } from '../../windows/model';

/** Toggles {@link clicked} in the room of window {@link win}; the error to show, or null when the homeserver took it. */
export async function reactInRoom(
  state: AppState,
  win: WindowState,
  clicked: ClickedReaction,
): Promise<string | null> {
  const room = roomOf(state, win);
  const session = matrixMediaSession(state, win.ref.accountKey);
  if (room === null || session === null) {
    return t('commands.room.unavailable');
  }
  if (isEncrypted(room.state)) {
    return t('matrix.send_encryption_not_ready');
  }
  const { eventId, key, ownEventId } = clicked;
  const sent = await toggleReaction(session, {
    roomId: room.state.roomId,
    eventId,
    key,
    ownReactionId: ownEventId,
  });
  return sent.ok ? null : describeApiError(sent.error);
}
