/**
 * The room window's content (WFE-367, decision 13): one Matrix room as a log
 * region named after the room, its timeline as lines in IRC density unless the
 * window overrides `density` (decision 15). The window's title follows the
 * room's display name (./useRoomTitle), and its topic line, with the lock mark
 * of an encrypted room, is ./windowKind's. Media loads as the window's account.
 * Over the log sit the action bar (./RoomActions) and the room's member count
 * (./MemberCount), which opens its members window (WFE-379). Its messages carry
 * short labels (./useRoomLabels), a reply links to the message it answers and
 * its reactions are chips under it (./useRoomReact, WFE-386). What is typed at
 * the command line is sent into the room (./roomPost). Scrolling to the top of
 * the log, `/more` and the gap marker load older events and fill gaps
 * (WFE-370, ./useRoomHistory). A restored window whose room `/sync` has
 * answered without (the account left it) says so and offers to join again
 * (./LeftLine, WFE-382).
 */

import { useMemo } from 'react';
import type { JSX } from 'react';

import { MemberCount } from './MemberCount';
import { RoomActions } from './RoomActions';
import { roomItems } from './roomItems';
import { RoomLines, type RoomLinesProps } from './RoomLines';
import { roomMarks } from './roomMarks';
import { typerNames } from './roomTyping';
import styles from './RoomWindow.module.css';
import { TypingLine } from './TypingLine';
import { useRoomHistory } from './useRoomHistory';
import { useRoomLabels } from './useRoomLabels';
import { useRoomReact } from './useRoomReact';
import { useRoomTitle } from './useRoomTitle';
import type { AppState } from '../../state/appState';
import { roomName } from '../../state/matrixRoomName';
import { loadedRoom } from '../../state/roomMembersWindow';
import { matrixMediaSession, matrixUserId, roomFocus, roomOf } from '../../state/roomWindow';
import { bufferFor } from '../../state/selectors';
import { useAppState } from '../../state/StateContext';
import { Scrollback } from '../../ui/Scrollback';
import { MatrixMediaProvider } from '../../views/MatrixMediaContext';
import type { WindowState } from '../../windows/model';

/** The room {@link win} shows when the account's `/sync` has answered without it; null while it is joined or `/sync` has not answered. */
function leftRoom(state: AppState, win: WindowState): RoomLinesProps['left'] {
  const { accountKey, target } = win.ref;
  const synced = accountKey !== null && state.matrix.has(accountKey);
  return synced && target !== null && roomOf(state, win) === null
    ? { roomId: target, name: win.title }
    : null;
}

/** The log of the room window {@link win}. */
function RoomLog({ win }: { readonly win: WindowState }): JSX.Element {
  const state = useAppState();
  const { accountKey } = win.ref;
  const room = roomOf(state, win);
  const loaded = loadedRoom(state, win);
  const me = matrixUserId(state, accountKey);
  const left = leftRoom(state, win);
  const name = room === null ? null : roomName(room.state, me);
  const items = useMemo(() => (room === null ? null : roomItems(room, me)), [room, me]);
  const history = useRoomHistory(win, room);
  const marks = roomMarks(room);
  const buffer = bufferFor(state, win.id);
  const onReact = useRoomReact(win);
  useRoomTitle(win, name);
  useRoomLabels(win.id, items);
  return (
    <MatrixMediaProvider session={matrixMediaSession(state, accountKey)}>
      <div className={styles['room']}>
        <RoomActions win={win} />
        {loaded === null ? null : <MemberCount room={loaded.room} target={loaded.target} />}
        <div className={styles['log']}>
          <Scrollback label={name ?? win.title} onReachTop={history.reachTop}>
            <RoomLines
              accountKey={accountKey}
              beginning={marks.beginning}
              clockFormat={state.settings.clockFormat}
              density={win.display.density ?? 'lines'}
              focus={roomFocus(state, win)}
              gap={marks.gap}
              items={items}
              key={marks.oldest}
              labels={buffer.labels}
              left={left}
              onLoad={history.load}
              onReact={onReact}
              printed={buffer.lines}
              status={history.status}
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
