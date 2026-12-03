/**
 * `/mkroom <name> [--public] [--alias <localpart>] [--topic <text>]
 * [--encrypted] [--version <v>] [--invite @a:b …]` (WFE-413, decision 6):
 * make a Matrix room as the account of the focused window and open its window,
 * placed as `--in`, the `room` kind's setting or the default say. `--public`
 * makes a `public_chat` room (not published to the directory), otherwise it is
 * `private_chat`; a private room is end-to-end encrypted, a public one only
 * with `--encrypted`. A taken alias and an unsupported room version each print
 * one line of their own; any other failure prints as the status window words
 * it. It exists only for an account whose instance has the `matrix` capability.
 */

import { type ApiError, describeApiError } from '../../api/errors';
import { type CreateRoomOptions, createRoom } from '../../api/matrix/createRoom';
import { t } from '../../i18n/translate';
import { roomAwaited } from '../../state/matrixPending';
import { roomWindowOpen } from '../../state/roomsWindow';
import { resolveActor } from '../matrixActor';
import { ENCRYPTION } from '../matrixDirectRoom';
import { type RoomSpec, parseMkroomArgs } from '../mkroomArgs';
import { placedRun } from '../openWindowRun';
import { OK, fail } from '../outcome';
import type { CommandContext, CommandDefinition, CommandOutcome } from '../types';

/** The `createRoom` options {@link spec} asks for; what it leaves out is left to the homeserver. */
function optionsOf(spec: RoomSpec): CreateRoomOptions {
  return {
    name: spec.name,
    preset: spec.isPublic ? 'public_chat' : 'private_chat',
    ...(spec.alias === null ? {} : { roomAliasName: spec.alias }),
    ...(spec.topic === null ? {} : { topic: spec.topic }),
    ...(spec.version === null ? {} : { roomVersion: spec.version }),
    ...(spec.invite.length === 0 ? {} : { invite: spec.invite }),
    ...(spec.encrypted || !spec.isPublic ? { initialState: [ENCRYPTION] } : {}),
  };
}

/** The one line for a failed creation: a taken alias and an unsupported version have their own. */
function describeFailure(error: ApiError): string {
  if (error.kind !== 'matrix') {
    return describeApiError(error);
  }
  switch (error.error.errcode) {
    case 'M_ROOM_IN_USE':
      return t('commands.defs.mkroom.alias_taken', { message: error.error.message });
    case 'M_UNSUPPORTED_ROOM_VERSION':
      return t('commands.room.unsupported_version', { message: error.error.message });
    default:
      return describeApiError(error);
  }
}

/** Make the room the line describes and open its window. */
async function handle(args: string, context: CommandContext): Promise<CommandOutcome> {
  const parsed = parseMkroomArgs(args, t('commands.defs.mkroom.usage'));
  if (!parsed.ok) {
    return fail(parsed.error);
  }
  const actor = resolveActor(context);
  if (!actor.ok) {
    return actor.error;
  }
  const made = await createRoom(actor.value.session, optionsOf(parsed.value));
  if (!made.ok) {
    return fail(describeFailure(made.error));
  }
  context.dispatch(roomAwaited(actor.value.accountKey, made.value));
  context.dispatchWindows(roomWindowOpen(actor.value.accountKey, made.value, made.value));
  return OK;
}

/** The `/mkroom` definition. */
export const command: CommandDefinition = {
  name: 'mkroom',
  get usage(): string {
    return t('commands.defs.mkroom.usage');
  },
  get summary(): string {
    return t('commands.defs.mkroom.summary');
  },
  requires: 'matrix',
  run: placedRun(handle),
};
