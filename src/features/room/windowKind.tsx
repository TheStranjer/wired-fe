/**
 * The `room` window kind (WFE-367, decision 13): one Matrix room, opened with
 * `openRoom` (src/state/roomWindow) as `{ kind: 'room', accountKey: <the
 * account>, target: <room id> }`. ./RoomWindow shows its timeline as lines;
 * the pane's topic line is the room's topic with a lock mark when it is
 * encrypted (./roomTopic). Plain text typed at the command line is sent into
 * the room as a message, `/me` text as an action (./roomPost). Part of the
 * saved desk (WFE-382, src/state/deskSnapshot): a window restored for a room
 * the account has left offers to join it again (./LeftLine).
 */

import { postToRoom } from './roomPost';
import { roomTopic } from './roomTopic';
import { RoomWindow } from './RoomWindow';
import { roomOf } from '../../state/roomWindow';
import type { WindowKindDefinition } from '../../state/windowKind';

/** The self-registered definition src/app/windowKinds.ts collects. */
export const windowKind: WindowKindDefinition = {
  kind: 'room',
  topic: (window, state) => roomTopic(roomOf(state, window)),
  Component: RoomWindow,
  onPost: postToRoom,
};
