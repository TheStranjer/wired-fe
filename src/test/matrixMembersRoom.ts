/**
 * A joined Matrix room built from state events for the members tests: its
 * state and its members model come from the same events, so a test says only
 * who is in the room and what power they hold.
 */
import { roomWith } from './matrixRoom';
import { applyMemberEvents, emptyMembers } from '../state/matrixMembers';
import type { StateEventInput } from '../state/matrixRoom';
import { type MatrixRoom, emptyRoom } from '../state/matrixSyncRoom';

/** The room `!room:example.org` with {@link events} as its state and as its members' source. */
export function memberRoom(...events: readonly StateEventInput[]): MatrixRoom {
  return {
    ...emptyRoom('!room:example.org'),
    state: roomWith(...events),
    members: applyMemberEvents(emptyMembers(), events),
  };
}
