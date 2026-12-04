/**
 * `/part` (alias `/leave`; WFE-372, decision 6): leave a Matrix room. When the
 * first word is a room alias or id, `/part <#alias|!id> [reason]` leaves that
 * room, whatever window is focused: an alias must be one of a room the account
 * is in, an id may also be an invite to turn down. Otherwise `/part [reason]`
 * in a room window leaves its room, the whole line being the reason. Any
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
import { isRoomName, parsePartArgs } from '../roomNameArgs';
import { describeRoomFailure } from '../roomRefusal';
import type { CommandContext, CommandDefinition, CommandOutcome } from '../types';

/** The room to leave, why, and what to call it. */
type Leaving = { readonly roomId: string; readonly reason: string; readonly name: string };

/** What {@link win} leaves when it is a room window: the room it shows, called by the window's title. */
function focusedRoom(win: WindowState, reason: string): Leaving | null {
  const roomId = win.ref.kind === 'room' ? win.ref.target : null;
  return roomId === null ? null : { roomId, reason, name: win.title };
}

/** Whether {@link accountKey} has joined room {@link roomId}, is invited to it, or awaits it from `/sync`. */
function holdsRoom(state: AppState, accountKey: string, roomId: string): boolean {
  const account = state.matrix.get(accountKey);
  const held = [account?.rooms, account?.invites, account?.pending];
  return held.some((ids) => ids?.has(roomId) === true);
}

/**
 * The id of the room {@link room} names for {@link accountKey}, an id or an
 * alias of a joined room; null when the account is not in it.
 */
function roomIdOf(state: AppState, accountKey: string, room: string): string | null {
  if (!room.startsWith('!')) {
    return joinedRoom(state, accountKey, room)?.state.roomId ?? null;
  }
  return holdsRoom(state, accountKey, room) ? room : null;
}

/** Which room {@link args} leave: the one the line names, else the focused room window's. */
function whatToLeave(
  args: string,
  context: CommandContext,
  accountKey: string,
): Result<Leaving, string> {
  const line = args.trim();
  const [first = ''] = line.split(/\s+/u);
  const focused = isRoomName(first) ? null : focusedRoom(activeWindow(context.windows), line);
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
