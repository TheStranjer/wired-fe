/**
 * The action that carries events of one Matrix room the decryptor (WFE-389)
 * has worked on after they reached the timeline: a room key arrived and an
 * encrypted event now has its clear form, or a retry found a different reason
 * it still cannot be read. Events that are decrypted before they join the
 * timeline (`/sync`, `/messages`) never need it.
 */
import type { MatrixAccountState } from './matrixSync';
import { replaceDecrypted } from './matrixTimelineEdit';
import type { TimelineEvent } from './matrixTimelineTypes';

/** Events of a room, as the decryptor leaves them: clear (with `trust`) or still encrypted (with `utd`). */
export type MatrixDecryptedAction = {
  readonly type: 'matrixDecrypted';
  readonly accountKey: string;
  readonly roomId: string;
  readonly events: readonly TimelineEvent[];
};

/**
 * The state with each event of {@link action} swapped in for the event of the
 * same id the room's timeline holds; the same state when the room is not known.
 */
export function withDecrypted<
  S extends { readonly matrix: ReadonlyMap<string, MatrixAccountState> },
>(state: S, action: MatrixDecryptedAction): S {
  const account = state.matrix.get(action.accountKey);
  const room = account?.rooms.get(action.roomId);
  if (account === undefined || room === undefined) {
    return state;
  }
  const timeline = action.events.reduce(
    (current, event) => replaceDecrypted(current, event.event_id, event),
    room.timeline,
  );
  const rooms = new Map(account.rooms).set(action.roomId, { ...room, timeline });
  return { ...state, matrix: new Map(state.matrix).set(action.accountKey, { ...account, rooms }) };
}
