/**
 * `POST /_matrix/client/v3/createRoom` (client-server API `create_room.yaml`):
 * make a new room.
 */
import { type MatrixSession, matrixRequest } from './request';
import { RoomIdSchema } from './shared';
import type { Result } from '../../lib/result';
import type { ApiError } from '../errors';

/** A state event to set in the new room. */
type InitialState = {
  readonly type: string;
  readonly state_key?: string;
  readonly content: Readonly<Record<string, unknown>>;
};

/** What the new room is; every field is optional and left to the homeserver's default. */
export type CreateRoomOptions = {
  readonly name?: string;
  readonly topic?: string;
  /** `public` lists the room in the published directory. */
  readonly visibility?: 'public' | 'private';
  readonly preset?: 'private_chat' | 'public_chat' | 'trusted_private_chat';
  /** The local part of the alias, without `#` or the server. */
  readonly roomAliasName?: string;
  /** User ids to invite. */
  readonly invite?: readonly string[];
  readonly isDirect?: boolean;
  readonly roomVersion?: string;
  /** Extra keys for the `m.room.create` content, such as `m.federate`. */
  readonly creationContent?: Readonly<Record<string, unknown>>;
  readonly initialState?: readonly InitialState[];
  readonly powerLevelContentOverride?: Readonly<Record<string, unknown>>;
};

/** The request body: {@link CreateRoomOptions} under the wire's names. */
function createBody(options: CreateRoomOptions): Record<string, unknown> {
  return {
    name: options.name,
    topic: options.topic,
    visibility: options.visibility,
    preset: options.preset,
    room_alias_name: options.roomAliasName,
    invite: options.invite,
    is_direct: options.isDirect,
    room_version: options.roomVersion,
    creation_content: options.creationContent,
    initial_state: options.initialState,
    power_level_content_override: options.powerLevelContentOverride,
  };
}

/** Creates a room and returns its id. */
export async function createRoom(
  session: MatrixSession,
  options: CreateRoomOptions,
  signal?: AbortSignal,
): Promise<Result<string, ApiError>> {
  return await matrixRequest(session, {
    method: 'POST',
    path: '/v3/createRoom',
    body: createBody(options),
    schema: RoomIdSchema,
    signal,
  });
}
