/**
 * What `/copy` copies in a Matrix room window (WFE-387): a message the first
 * word names by its label (state/matrixLabels) copies as the matrix.to
 * permalink `https://matrix.to/#/<roomId>/<eventId>?via=<own server>`, the
 * server being the one the acting account's Matrix user id names; with no
 * label it copies the room's own permalink, its canonical alias when it has
 * one, else its id with the same `via`. Any other window is the post
 * resolver's business, so this answers null there.
 */

import { LABEL_WORD } from './matrixTarget';
import type { CommandContext } from './types';
import { splitFirstWord } from './words';
import { t } from '../i18n/translate';
import { matrixToLink } from '../lib/matrixLinks';
import { type Result, err, ok } from '../lib/result';
import { eventForLabel } from '../state/matrixLabels';
import { stateContent, stringField } from '../state/matrixRoom';
import type { MatrixRoom } from '../state/matrixSyncRoom';
import { matrixUserId, roomOf } from '../state/roomWindow';
import { activeWindow } from '../windows/model';

/** The server of the Matrix user id {@link userId} as a `via` list: what follows its first `:`; none when it has no server. */
function viaOf(userId: string): readonly string[] {
  const colon = userId.indexOf(':');
  return colon === -1 ? [] : [userId.slice(colon + 1)];
}

/** The permalink of the room {@link roomId}: its canonical alias when {@link room} has one, else its id reached through {@link via}. */
function roomLink(room: MatrixRoom | null, roomId: string, via: readonly string[]): string {
  const content = room === null ? undefined : stateContent(room.state, 'm.room.canonical_alias');
  const alias = stringField(content, 'alias');
  return alias === undefined || alias === ''
    ? matrixToLink({ id: roomId, via })
    : matrixToLink({ id: alias, via: [] });
}

/**
 * The link `/copy {@link args}` puts on the clipboard when the active window
 * is a room window; null for any other window, and a refusal naming a label
 * the room's messages never had.
 */
export function matrixCopyLink(
  args: string,
  context: CommandContext,
): Result<string, string> | null {
  const { state } = context;
  const win = activeWindow(state.windows);
  const { accountKey, target: roomId } = win.ref;
  if (win.ref.kind !== 'room' || roomId === null) {
    return null;
  }
  const room = roomOf(state, win);
  const via = viaOf(matrixUserId(state, accountKey));
  const [word] = splitFirstWord(args);
  if (!LABEL_WORD.test(word)) {
    return ok(roomLink(room, roomId, via));
  }
  const eventId = room === null ? null : eventForLabel(room, word);
  return eventId === null
    ? err(t('commands.no_post_here', { label: word }))
    : ok(matrixToLink({ id: roomId, eventId, via }));
}
