/**
 * The arguments of `/join` and `/part` (WFE-372): a Matrix room alias
 * (`#name:server`) or room id (`!opaque:server`, or `!opaque` from room
 * version 12 on), then for `/join` the servers to try after `via`, and for
 * `/part` an optional reason that is the rest of the line.
 */

import { t } from '../i18n/translate';
import { type Result, err, ok } from '../lib/result';

/**
 * A room alias (`#`, a localpart without `:`, `:`, a server name) or a room id
 * (`!`, an opaque part without `:`, then `:` and a server name unless the room
 * version dropped it).
 */
const ROOM_NAME = /^(?:#[^\s:]+:\S+|![^\s:]+(?::\S+)?)$/u;

/** The word that introduces the servers of a `/join`. */
const VIA = 'via';

/** The room `/join` names and the servers to join through. */
type JoinArgs = { readonly room: string; readonly via: readonly string[] };

/** The room `/part` names, and why it is left. */
type PartArgs = { readonly room: string; readonly reason: string };

/** The refusal to a first word that is no room alias or id. */
function badRoom(word: string): string {
  return t('commands.room.bad_room', { word });
}

/** Whether {@link word} is shaped like a room alias or id. */
export function isRoomName(word: string): boolean {
  return ROOM_NAME.test(word);
}

/** {@link args} as a room and its `via` servers; refused with {@link usage} when the line is not that shape. */
export function parseJoinArgs(args: string, usage: string): Result<JoinArgs, string> {
  const [room, keyword, ...via] = args.trim().split(/\s+/u);
  if (room === undefined || room === '') {
    return err(t('commands.usage', { usage }));
  }
  if (!ROOM_NAME.test(room)) {
    return err(badRoom(room));
  }
  if (keyword === undefined) {
    return ok({ room, via: [] });
  }
  return keyword.toLowerCase() === VIA && via.length > 0
    ? ok({ room, via })
    : err(t('commands.usage', { usage }));
}

/** {@link args} as the room a `/part` names, and the reason after it. */
export function parsePartArgs(args: string, usage: string): Result<PartArgs, string> {
  const trimmed = args.trim();
  const gap = trimmed.search(/\s/u);
  const room = gap === -1 ? trimmed : trimmed.slice(0, gap);
  if (room === '') {
    return err(t('commands.usage', { usage }));
  }
  return ROOM_NAME.test(room)
    ? ok({ room, reason: gap === -1 ? '' : trimmed.slice(gap).trim() })
    : err(badRoom(room));
}
