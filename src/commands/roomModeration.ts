/**
 * The run `/invite`, `/kick`, `/ban` and `/unban` share (WFE-373, decision 6):
 * resolve the focused room, read the user (and reason), check the acting
 * account's power levels so a refusal sends nothing, then make the call and
 * print what happened. The server still decides: a failure prints one line.
 */

import { OK, fail } from './outcome';
import { describeRefusal, describeRoomFailure } from './roomRefusal';
import { resolveRoomTarget } from './roomTarget';
import { type UserArgsSpec, parseUserArgs } from './roomUserArgs';
import type { CommandDefinition } from './types';
import { banUser, inviteUser, kickUser, unbanUser } from '../api/matrix/membership';
import { type ModerationAction, moderationRefusal } from '../state/matrixRoomPower';

/** The call each action makes. */
const CALLS = { invite: inviteUser, kick: kickUser, ban: banUser, unban: unbanUser } as const;

/** What one action prints on success, and how its arguments read. */
export type ModerationSpec = UserArgsSpec & {
  readonly action: ModerationAction;
  /** The line for the user it was done to. */
  readonly done: (user: string) => string;
};

/** The run of the command that does {@link spec}'s action to a user of the focused room. */
export function moderationRun(spec: ModerationSpec): CommandDefinition['run'] {
  return async (args, context) => {
    const target = resolveRoomTarget(context);
    if (!target.ok) {
      return fail(target.error);
    }
    const parsed = parseUserArgs(args, spec);
    if (!parsed.ok) {
      return fail(parsed.error);
    }
    const { room, roomId, session, userId } = target.value;
    const refusal = moderationRefusal(room.state, userId, {
      action: spec.action,
      target: parsed.value.userId,
    });
    if (refusal !== null) {
      return fail(describeRefusal(spec.action, refusal, parsed.value.userId));
    }
    const answer = await CALLS[spec.action](session, { roomId, ...parsed.value });
    if (!answer.ok) {
      return fail(describeRoomFailure(spec.action, answer.error));
    }
    context.print(spec.done(parsed.value.userId));
    return OK;
  };
}
