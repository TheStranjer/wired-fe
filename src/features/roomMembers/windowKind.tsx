/**
 * The `roomMembers` window kind (WFE-379, decision 13): who is in one Matrix
 * room, opened with `/members` or a click on the room header's member count as
 * `{ kind: 'roomMembers', accountKey: <the account>, target: <room id> }`
 * (src/state/roomMembersWindow). ./RoomMembersWindow lists the members by
 * power, then the invited. Nothing is posted here, and the window is not part
 * of the saved desk yet (src/state/deskSnapshot).
 */

import { RoomMembersWindow } from './RoomMembersWindow';
import type { WindowKindDefinition } from '../../state/windowKind';

/** The self-registered definition src/app/windowKinds.ts collects. */
export const windowKind: WindowKindDefinition = {
  kind: 'roomMembers',
  topic: (window) => window.title,
  Component: RoomMembersWindow,
};
