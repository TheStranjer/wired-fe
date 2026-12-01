/**
 * What saying something in a room window means (WFE-371): plain text goes into
 * the room as an `m.text` message, with a local echo (src/matrix/send); a
 * draft made by `/me` goes as an `m.emote`, and one made by `/reply` or `/edit`
 * (WFE-385) answers or replaces a message (`draft.relation`). A room that was
 * upgraded takes nothing: one line points at the new room (WFE-412). Files the draft
 * carries (WFE-388) are uploaded and sent first, one event each
 * (src/matrix/sendFiles); the text, if any, follows as the caption. The hook
 * point is the one every
 * postable kind has (`onPost`); it resolves to the error to show, or null.
 */

import { t } from '../../i18n/translate';
import { sendText } from '../../matrix/send';
import { sendFiles } from '../../matrix/sendFiles';
import type { Draft } from '../../state/draft';
import { tombstone } from '../../state/matrixRoomInfo';
import { roomOf } from '../../state/roomWindow';
import type { PostContext } from '../../state/windowKind';
import type { WindowState } from '../../windows/model';

/** The room that replaced the one {@link win} shows, when it has a tombstone; null otherwise. */
function replacedBy(state: PostContext['state'], win: WindowState): string | null {
  const room = roomOf(state, win);
  return room === null ? null : (tombstone(room.state)?.replacementRoom ?? null);
}

/** Sends {@link draft} into the room {@link win} shows, as the window's account. */
export async function postToRoom(
  draft: Draft,
  win: WindowState,
  context: PostContext,
): Promise<string | null> {
  const { accountKey, target } = win.ref;
  if (accountKey === null || target === null) {
    return t('state.no_post_here');
  }
  const gone = replacedBy(context.state, win);
  if (gone !== null) {
    return t('features.room.post_replaced', { room: gone });
  }
  const files = draft.files ?? [];
  if (files.length > 0) {
    const refused = await sendFiles(context, { accountKey, roomId: target, files });
    if (refused !== null || draft.text.trim() === '') {
      return refused;
    }
  }
  const msgtype = draft.emote === true ? 'm.emote' : 'm.text';
  const { relation } = draft;
  return await sendText(context, {
    accountKey,
    roomId: target,
    text: draft.text,
    msgtype,
    ...(relation === undefined ? {} : { relation }),
  });
}
