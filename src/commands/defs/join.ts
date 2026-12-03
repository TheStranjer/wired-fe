/**
 * `/join <#alias:server | !roomid:server> [via server…]` (WFE-372, decision 6,
 * decision 13): join a Matrix room and open its window, placed as `--in`, the
 * `room` kind's setting or the default say. A room the account is already in
 * is only opened. `M_FORBIDDEN`, `M_NOT_FOUND` and `M_UNKNOWN` each print one
 * line of their own; any other failure prints as the status window words it.
 * It exists only for an account whose instance has the `matrix` capability.
 */

import { type ApiError, describeApiError } from '../../api/errors';
import type { MatrixError } from '../../api/matrix/error';
import { joinRoom } from '../../api/matrix/join';
import type { MessageKey } from '../../i18n/messages';
import { t } from '../../i18n/translate';
import { roomAwaited } from '../../state/matrixPending';
import { joinedRoom } from '../../state/matrixRoomAlias';
import { roomWindowOpen } from '../../state/roomsWindow';
import { resolveActor } from '../matrixActor';
import { placedRun } from '../openWindowRun';
import { OK, fail } from '../outcome';
import { parseJoinArgs } from '../roomNameArgs';
import type { CommandContext, CommandDefinition, CommandOutcome } from '../types';

/** The line each refusal the homeserver gives to a join has. */
const FAILURES: Readonly<Partial<Record<MatrixError['type'], MessageKey>>> = {
  forbidden: 'commands.defs.join.forbidden',
  'not-found': 'commands.defs.join.not_found',
  unknown: 'commands.defs.join.unknown',
};

/** The one line for a join of {@link room} that failed with {@link error}. */
function describeFailure(room: string, error: ApiError): string {
  if (error.kind !== 'matrix') {
    return describeApiError(error);
  }
  const key = FAILURES[error.error.type];
  return key === undefined
    ? describeApiError(error)
    : t(key, { room, message: error.error.message });
}

/** Show the window of room {@link roomId} of {@link accountKey}, as the context places opens. */
function show(context: CommandContext, accountKey: string, roomId: string): CommandOutcome {
  context.dispatchWindows(roomWindowOpen(accountKey, roomId, roomId));
  return OK;
}

/** {@link show} for a room just joined, which `/sync` has yet to bring. */
function showJoined(context: CommandContext, accountKey: string, roomId: string): CommandOutcome {
  context.dispatch(roomAwaited(accountKey, roomId));
  return show(context, accountKey, roomId);
}

/** Join the room the line names, unless the account is in it, and open its window. */
async function handle(args: string, context: CommandContext): Promise<CommandOutcome> {
  const parsed = parseJoinArgs(args, t('commands.defs.join.usage'));
  if (!parsed.ok) {
    return fail(parsed.error);
  }
  const actor = resolveActor(context);
  if (!actor.ok) {
    return actor.error;
  }
  const { accountKey, session } = actor.value;
  const { room, via } = parsed.value;
  const joined = joinedRoom(context.state, accountKey, room);
  if (joined !== null) {
    return show(context, accountKey, joined.state.roomId);
  }
  const answer = await joinRoom(session, { roomIdOrAlias: room, via });
  return answer.ok
    ? showJoined(context, accountKey, answer.value)
    : fail(describeFailure(room, answer.error));
}

/** The `/join` definition. */
export const command: CommandDefinition = {
  name: 'join',
  get usage(): string {
    return t('commands.defs.join.usage');
  },
  get summary(): string {
    return t('commands.defs.join.summary');
  },
  requires: 'matrix',
  run: placedRun(handle),
};
