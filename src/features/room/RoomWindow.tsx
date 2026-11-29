/**
 * The room window's content (WFE-367, decision 13): one Matrix room as a log
 * region named after the room, its timeline as lines in IRC density unless the
 * window overrides `density` (decision 15). The window's title follows the
 * room's display name (./useRoomTitle), and its topic line, with the lock mark
 * of an encrypted room, is ./windowKind's. Above the log sit the action bar
 * (./RoomActions) and the room's member count (./MemberCount), which opens its
 * members window. Media loads as the window's account. What is typed at the
 * command line is sent into the room (./roomPost).
 */

import { useMemo } from 'react';
import type { JSX } from 'react';

import { MemberCount } from './MemberCount';
import { RoomActions } from './RoomActions';
import { roomItems } from './roomItems';
import { RoomLines } from './RoomLines';
import { typerNames } from './roomTyping';
import styles from './RoomWindow.module.css';
import { TypingLine } from './TypingLine';
import { useRoomTitle } from './useRoomTitle';
import { roomName } from '../../state/matrixRoomName';
import { loadedRoom } from '../../state/roomMembersWindow';
import { matrixMediaSession, matrixUserId, roomOf } from '../../state/roomWindow';
import { bufferFor } from '../../state/selectors';
import { useAppState } from '../../state/StateContext';
import { Scrollback } from '../../ui/Scrollback';
import { MatrixMediaProvider } from '../../views/MatrixMediaContext';
import type { WindowState } from '../../windows/model';

/** The log of the room window {@link win}. */
function RoomLog({ win }: { readonly win: WindowState }): JSX.Element {
  const state = useAppState();
  const { accountKey } = win.ref;
  const room = roomOf(state, win);
  const loaded = loadedRoom(state, win);
  const me = matrixUserId(state, accountKey);
  const name = room === null ? null : roomName(room.state, me);
  const items = useMemo(() => (room === null ? null : roomItems(room, me)), [room, me]);
  useRoomTitle(win, name);
  return (
    <MatrixMediaProvider session={matrixMediaSession(state, accountKey)}>
      <div className={styles['room']}>
        <RoomActions win={win} />
        {loaded === null ? null : <MemberCount room={loaded.room} target={loaded.target} />}
        <div className={styles['log']}>
          <Scrollback label={name ?? win.title}>
            <RoomLines
              accountKey={accountKey}
              clockFormat={state.settings.clockFormat}
              density={win.display.density ?? 'lines'}
              gap={(room?.timeline.gapBefore ?? null) !== null}
              items={items}
              printed={bufferFor(state, win.id).lines}
              windowId={win.id}
            />
          </Scrollback>
        </div>
        <TypingLine names={typerNames(room, me)} />
      </div>
    </MatrixMediaProvider>
  );
}

/** The room window {@link windowId}; a window that is not open shows an empty log. */
export function RoomWindow({ windowId }: { readonly windowId: string }): JSX.Element {
  const win = useAppState().windows.windows.find((candidate) => candidate.id === windowId);
  return win === undefined ? (
    <Scrollback label={windowId}>{null}</Scrollback>
  ) : (
    <RoomLog win={win} />
  );
}
