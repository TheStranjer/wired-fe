/**
 * Builders for Matrix room state tests: a room made of state events given as
 * `[type, stateKey, content]` or as members, so a test says only what matters.
 */
import {
  type MatrixRoomState,
  type StateEventInput,
  applyStateEvents,
  createMatrixRoom,
} from '../state/matrixRoom';

/** The sender of every event the builders make, and the creator of the room unless a test says otherwise. */
export const CREATOR = '@creator:example.org';

/** A state event of {@link type} with {@link stateKey}, sent by the creator. */
export function stateOf(
  type: string,
  content: Record<string, unknown>,
  stateKey = '',
): StateEventInput {
  return { type, state_key: stateKey, sender: CREATOR, content };
}

/** An `m.room.member` event for {@link userId}. */
export function memberOf(
  userId: string,
  membership: string,
  displayname?: string,
): StateEventInput {
  const content = displayname === undefined ? { membership } : { membership, displayname };
  return { type: 'm.room.member', state_key: userId, sender: userId, content };
}

/** A room `!room:example.org` with {@link events} applied. */
export function roomWith(...events: readonly StateEventInput[]): MatrixRoomState {
  return applyStateEvents(createMatrixRoom('!room:example.org'), events);
}
