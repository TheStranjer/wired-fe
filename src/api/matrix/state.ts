/**
 * `GET /_matrix/client/v3/rooms/{roomId}/state` and `PUT
 * .../state/{type}/{stateKey}` (client-server API `room_state.yaml`): read a
 * room's whole state, or set one state event.
 */
import * as v from 'valibot';

import { type ClientEvent, ClientEventSchema } from './event';
import { joinPath } from './path';
import { type MatrixSession, matrixRequest } from './request';
import { EventIdSchema } from './shared';
import type { Result } from '../../lib/result';
import type { ApiError } from '../errors';

/** Fetches every state event of a room (as of when the account left, if it has). */
export async function getRoomState(
  session: MatrixSession,
  roomId: string,
  signal?: AbortSignal,
): Promise<Result<readonly ClientEvent[], ApiError>> {
  return await matrixRequest(session, {
    method: 'GET',
    path: joinPath('v3', 'rooms', roomId, 'state'),
    schema: v.array(ClientEventSchema),
    signal,
  });
}

/** The state event to set; the state key is empty for most types. */
export type StateOptions = {
  readonly roomId: string;
  readonly type: string;
  readonly stateKey: string;
  readonly content: Readonly<Record<string, unknown>>;
};

/** Sets a state event and returns its event id. */
export async function setRoomState(
  session: MatrixSession,
  options: StateOptions,
  signal?: AbortSignal,
): Promise<Result<string, ApiError>> {
  return await matrixRequest(session, {
    method: 'PUT',
    path: joinPath('v3', 'rooms', options.roomId, 'state', options.type, options.stateKey),
    body: options.content,
    schema: EventIdSchema,
    signal,
  });
}
