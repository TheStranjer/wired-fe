/**
 * `/join <#alias:server | !roomid[:server]> [via server…]` (WFE-372, decision 6,
 * decision 13): join a Matrix room and open its window, placed as `--in`, the
 * `room` kind's setting or the default say. A room the account is already in
 * is only opened. `M_FORBIDDEN`, `M_NOT_FOUND` and `M_UNKNOWN` each print one
 * line of their own; any other failure prints as the status window words it.
 * Joining on a pending direct invite also records the room in `m.direct`
 * (WFE-421); a failure there prints to the status window and the join stands.
 * It exists only for an account whose instance has the `matrix` capability.
 */

import { type ApiError, describeApiError } from '../../api/errors';
import type { MatrixError } from '../../api/matrix/error';
import { joinRoom } from '../../api/matrix/join';
import type { MessageKey } from '../../i18n/messages';
import { t } from '../../i18n/translate';
import { printAction } from '../../state/appState';
import { directInviter } from '../../state/matrixDirect';
import { roomAwaited } from '../../state/matrixPending';
import { joinedRoom } from '../../state/matrixRoomAlias';
import { inviteName } from '../../state/matrixRoomName';
import type { MatrixInvite } from '../../state/matrixSync';
import { roomWindowOpen } from '../../state/roomsWindow';
import { STATUS_WINDOW_ID } from '../../windows/model';
import { type MatrixActor, resolveActor } from '../matrixActor';
import { recordDirectRoom } from '../matrixRecordDirect';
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

/** Record the room of {@link invite}, just joined, in `m.direct` when the invite was direct. */
async function recordIfDirect(
  context: CommandContext,
  actor: MatrixActor,
  invite: MatrixInvite,
): Promise<void> {
  const { session, userId: me } = actor;
  const inviter = directInviter(invite.state, me);
  if (inviter === null) {
    return;
  }
  const { roomId } = invite.state;
  const saved = await recordDirectRoom(session, { me, userId: inviter, roomId });
  if (!saved.ok) {
    const name = inviteName(invite.state, me);
    const reason = describeApiError(saved.error);
    const text = t('commands.defs.join.direct_failed', { name, reason });
    context.dispatch(printAction(STATUS_WINDOW_ID, 'error', text));
  }
}

/**
 * Join the room of {@link target}, await it until `/sync` brings it, record it
 * when it answers a direct invite, and open its window.
 */
async function joinAndShow(
  context: CommandContext,
  actor: MatrixActor,
  target: { readonly room: string; readonly via: readonly string[] },
): Promise<CommandOutcome> {
  const { accountKey, session } = actor;
  const { room, via } = target;
  // Taken before the join: the next `/sync` drops the invite.
  const invites = context.state.matrix.get(accountKey)?.invites;
  const answer = await joinRoom(session, { roomIdOrAlias: room, via });
  if (!answer.ok) {
    return fail(describeFailure(room, answer.error));
  }
  context.dispatch(roomAwaited(accountKey, answer.value));
  const invite = invites?.get(answer.value);
  if (invite !== undefined) {
    await recordIfDirect(context, actor, invite);
  }
  return show(context, accountKey, answer.value);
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
  const { accountKey } = actor.value;
  const joined = joinedRoom(context.state, accountKey, parsed.value.room);
  return joined === null
    ? await joinAndShow(context, actor.value, parsed.value)
    : show(context, accountKey, joined.state.roomId);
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
