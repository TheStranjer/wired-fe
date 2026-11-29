/**
 * `/part [reason]` (alias `/leave`; WFE-372, decision 6): leave the Matrix
 * room of the focused room window and close that window. Anywhere else the
 * room is named, `/part <#alias|!id> [reason]`: an alias must be one of a
 * room the account is in, an id may also be an invite to turn down. Any
 * window that shows the room closes. The server's refusal prints one line.
 * It exists only for an account whose instance has the `matrix` capability.
 */

import { leaveRoom } from '../../api/matrix/membership';
import { t } from '../../i18n/translate';
import { type Result, err, ok } from '../../lib/result';
import type { AppState } from '../../state/appState';
import { joinedRoom } from '../../state/matrixRoomAlias';
import { activeWindow, windowId } from '../../windows/model';
import type { WindowState } from '../../windows/model';
import { resolveActor } from '../matrixActor';
import { OK, fail } from '../outcome';
import { parsePartArgs } from '../roomNameArgs';
import { describeRoomFailure } from '../roomRefusal';
import type { CommandContext, CommandDefinition, CommandOutcome } from '../types';

/** The room to leave, why, and what to call it. */
type Leaving = { readonly roomId: string; readonly reason: string; readonly name: string };

/** What {@link win} leaves when it is a room window: the room it shows, called by the window's title. */
function focusedRoom(win: WindowState, reason: string): Leaving | null {
  const roomId = win.ref.kind === 'room' ? win.ref.target : null;
  return roomId === null ? null : { roomId, reason, name: win.title };
}

/** The id of the room {@link room} names for {@link accountKey}: an id as it is, an alias by the rooms it is in. */
function roomIdOf(state: AppState, accountKey: string, room: string): string | null {
  return room.startsWith('!') ? room : (joinedRoom(state, accountKey, room)?.state.roomId ?? null);
}

/** Which room {@link args} leave: the focused room window's, or the one the line names. */
function whatToLeave(
  args: string,
  context: CommandContext,
  accountKey: string,
): Result<Leaving, string> {
  const focused = focusedRoom(activeWindow(context.windows), args.trim());
  if (focused !== null) {
    return ok(focused);
  }
  const parsed = parsePartArgs(args, t('commands.defs.part.usage'));
  if (!parsed.ok) {
    return parsed;
  }
  const { room, reason } = parsed.value;
  const roomId = roomIdOf(context.state, accountKey, room);
  return roomId === null
    ? err(t('commands.defs.part.not_joined', { room }))
    : ok({ roomId, reason, name: room });
}

/** Leave the room the line names, close the windows that show it and say so. */
async function handle(args: string, context: CommandContext): Promise<CommandOutcome> {
  const actor = resolveActor(context);
  if (!actor.ok) {
    return actor.error;
  }
  const { accountKey, session } = actor.value;
  const leaving = whatToLeave(args, context, accountKey);
  if (!leaving.ok) {
    return fail(leaving.error);
  }
  const { roomId, reason, name } = leaving.value;
  const answer = await leaveRoom(session, reason === '' ? { roomId } : { roomId, reason });
  if (!answer.ok) {
    return fail(describeRoomFailure('part', answer.error));
  }
  const id = windowId({ kind: 'room', accountKey, target: roomId });
  context.dispatchWindows({ type: 'close', id });
  context.print(t('commands.defs.part.done', { room: name }));
  return OK;
}

/** The `/part` (alias `/leave`) definition. */
export const command: CommandDefinition = {
  name: 'part',
  aliases: ['leave'],
  get usage(): string {
    return t('commands.defs.part.usage');
  },
  get summary(): string {
    return t('commands.defs.part.summary');
  },
  requires: 'matrix',
  run: handle,
};
