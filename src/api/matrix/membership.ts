/**
 * The room membership actions (client-server API `leaving.yaml`,
 * `inviting.yaml`, `kicking.yaml`, `banning.yaml`): leave, forget, invite,
 * kick, ban and unban. Each answers with nothing on success.
 */
import { joinPath } from './path';
import { type MatrixCaller, type MatrixSession, matrixRequest } from './request';
import { AckSchema } from './shared';
import type { Result } from '../../lib/result';
import type { ApiError } from '../errors';

/** The one call all of them are: `POST /v3/rooms/{roomId}/{action}` with an optional body. */
async function roomAction(
  session: MatrixCaller,
  target: {
    readonly roomId: string;
    readonly action: string;
    readonly signal?: AbortSignal | undefined;
  },
  body?: Readonly<Record<string, string | undefined>>,
): Promise<Result<undefined, ApiError>> {
  return await matrixRequest(session, {
    method: 'POST',
    path: joinPath('v3', 'rooms', target.roomId, target.action),
    body,
    schema: AckSchema,
    signal: target.signal,
  });
}

/** Leaves a room, optionally saying why. */
export async function leaveRoom(
  session: MatrixCaller,
  room: { readonly roomId: string; readonly reason?: string },
  signal?: AbortSignal,
): Promise<Result<undefined, ApiError>> {
  return await roomAction(
    session,
    { roomId: room.roomId, action: 'leave', signal },
    { reason: room.reason },
  );
}

/** Forgets a room the account has left, dropping it from its history. */
export async function forgetRoom(
  session: MatrixSession,
  roomId: string,
  signal?: AbortSignal,
): Promise<Result<undefined, ApiError>> {
  return await roomAction(session, { roomId, action: 'forget', signal });
}

/** Another user a membership action is aimed at, and why. */
export type UserTarget = {
  readonly roomId: string;
  readonly userId: string;
  readonly reason?: string;
};

/** The shared call of the four actions that name a user. */
async function userAction(
  session: MatrixSession,
  action: string,
  options: { readonly target: UserTarget; readonly signal: AbortSignal | undefined },
): Promise<Result<undefined, ApiError>> {
  const { roomId, userId, reason } = options.target;
  return await roomAction(
    session,
    { roomId, action, signal: options.signal },
    { user_id: userId, reason },
  );
}

/** Invites a user to a room. */
export async function inviteUser(
  session: MatrixSession,
  target: UserTarget,
  signal?: AbortSignal,
): Promise<Result<undefined, ApiError>> {
  return await userAction(session, 'invite', { target, signal });
}

/** Kicks a user out of a room. */
export async function kickUser(
  session: MatrixSession,
  target: UserTarget,
  signal?: AbortSignal,
): Promise<Result<undefined, ApiError>> {
  return await userAction(session, 'kick', { target, signal });
}

/** Bans a user from a room. */
export async function banUser(
  session: MatrixSession,
  target: UserTarget,
  signal?: AbortSignal,
): Promise<Result<undefined, ApiError>> {
  return await userAction(session, 'ban', { target, signal });
}

/** Lifts a user's ban from a room. */
export async function unbanUser(
  session: MatrixSession,
  target: UserTarget,
  signal?: AbortSignal,
): Promise<Result<undefined, ApiError>> {
  return await userAction(session, 'unban', { target, signal });
}
