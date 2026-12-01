/**
 * A click on a reaction chip of a room window (WFE-386): toggles the reader's
 * own reaction through the account of the window, sending `m.reaction` or
 * redacting the reader's own. In an encrypted room the reaction goes out
 * encrypted, as text does (src/matrix/sendReaction, WFE-411). The call goes
 * through the account's bound Matrix session (WFE-408), so an expired token is
 * refreshed. Resolves to the error to show, or null.
 */

import { t } from '../../i18n/translate';
import type { DepsContext } from '../../matrix/sendDelivery';
import { toggleRoomReaction } from '../../matrix/sendReaction';
import { roomOf } from '../../state/roomWindow';
import type { ClickedReaction } from '../../views/MatrixReactions';
import type { WindowState } from '../../windows/model';

/** The window a reaction was clicked in and what sending from it needs. */
export type ReactionSite = {
  readonly context: DepsContext;
  readonly win: WindowState;
};

/** Toggles {@link clicked} in the room of {@link site}'s window; the error to show, or null when the homeserver took it. */
export async function reactInRoom(
  site: ReactionSite,
  clicked: ClickedReaction,
): Promise<string | null> {
  const { context, win } = site;
  const room = roomOf(context.state, win);
  const { accountKey } = win.ref;
  if (accountKey === null || room === null) {
    return t('commands.room.unavailable');
  }
  const { eventId, key, ownEventId } = clicked;
  return await toggleRoomReaction(context, accountKey, {
    roomId: room.state.roomId,
    eventId,
    key,
    ownReactionId: ownEventId,
  });
}
