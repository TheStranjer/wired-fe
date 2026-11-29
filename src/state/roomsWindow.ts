/**
 * The windows of the Matrix room views (WFE-368, decision 13, docs/MATRIX.md
 * section 2.6): the `rooms` list of one account, `{ kind: 'rooms', accountKey,
 * target: null }`, and the `room` window of one of its rooms, `{ kind: 'room',
 * accountKey, target: <room id> }`. Built here in the pure state layer so the
 * list's view, the commands and the app share them without importing each
 * other (AGENTS.md "Layout").
 */

import type { OpenAction, Placement } from './placement';
import type { AppAction } from './reducer';

/** Where the room list opens when nothing says otherwise: a split to the right, like `/people`. */
const ROOMS_PLACEMENT: Placement = 'vsplit';

/** The window-list transition that opens {@link accountKey}'s room list. */
export function roomsWindowOpen(accountKey: string): OpenAction {
  return {
    type: 'open',
    ref: { kind: 'rooms', accountKey, target: null },
    title: 'rooms',
  };
}

/** The window-list transition that opens the room {@link roomId} of {@link accountKey}, titled with {@link name}. */
export function roomWindowOpen(accountKey: string, roomId: string, name: string): OpenAction {
  return {
    type: 'open',
    ref: { kind: 'room', accountKey, target: roomId },
    title: name,
  };
}

/**
 * The app action that opens {@link accountKey}'s room list and shows it as
 * {@link placement} says: a split to the right unless a placement is given.
 */
export function openRoomsList(
  accountKey: string,
  placement: Placement = ROOMS_PLACEMENT,
): AppAction {
  return { type: 'openPlaced', action: roomsWindowOpen(accountKey), placement };
}
