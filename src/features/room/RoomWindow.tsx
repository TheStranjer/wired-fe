/**
 * The room window's content (WFE-367, decision 13): one Matrix room as a log
 * region named after the room, its timeline as lines in IRC density unless the
 * window overrides `density` (decision 15). The window's title follows the
 * room's display name (./useRoomTitle), and its topic line, with the lock mark
 * of an encrypted room, is ./windowKind's. Media loads as the window's account.
 * Over the log sit the action bar (./RoomActions) and the room's member count
 * (./MemberCount), which opens its members window (WFE-379), and, when a
 * member of an encrypted room changed identity, a warning (./IdentityWarning,
 * WFE-401). A room that was upgraded says so in a notice that joins its
 * successor (./ReplacedNotice, WFE-412), and one that continues an older room
 * starts with a line that opens it (./PredecessorLine). Its messages carry
 * short labels (./useRoomLabels), a reply links to the message it answers and
 * its reactions are chips under it (./useRoomReact, WFE-386). What is typed at
 * the command line is sent into the room (./roomPost). Scrolling to the top of
 * the log, `/more` and the gap marker load older events and fill gaps
 * (WFE-370, ./useRoomHistory). A restored window whose room `/sync` has
 * answered without (the account left it) says so and offers to join again
 * (./LeftLine, WFE-382); a room just joined or created shows the loading line
 * until `/sync` brings it (WFE-420). The room is marked read while the window
 * is on screen, focused and scrolled to the newest line (./useReadMarkers, WFE-377),
 * and the log shows where the reader left off and who has seen their last
 * message.
 */

import { useMemo, useState } from 'react';
import type { JSX } from 'react';

import { IdentityWarning } from './IdentityWarning';
import { MemberCount } from './MemberCount';
import { olderRoom } from './olderRoom';
import { ReplacedNotice } from './ReplacedNotice';
import { RoomActions } from './RoomActions';
import { roomContent, type RoomContent } from './roomContent';
import { RoomLines, type RoomLinesProps } from './RoomLines';
import { roomMarks } from './roomMarks';
import { typerNames } from './roomTyping';
import styles from './RoomWindow.module.css';
import { TypingLine } from './TypingLine';
import { useLeftOff } from './useLeftOff';
import { useReadMarkers } from './useReadMarkers';
import { useRoomHistory } from './useRoomHistory';
import { useRoomLabels } from './useRoomLabels';
import { useRoomReact } from './useRoomReact';
import { useRoomTitle } from './useRoomTitle';
import type { AppState } from '../../state/appState';
import { roomName } from '../../state/matrixRoomName';
import type { MatrixRoom } from '../../state/matrixSyncRoom';
import { loadedRoom } from '../../state/roomMembersWindow';
import { matrixMediaSession, matrixUserId, roomFocus, roomOf } from '../../state/roomWindow';
import { bufferFor } from '../../state/selectors';
import { useAppState } from '../../state/StateContext';
import { Scrollback } from '../../ui/Scrollback';
import { MatrixMediaProvider } from '../../views/MatrixMediaContext';
import type { WindowState } from '../../windows/model';

/** The room {@link win} shows when the account's `/sync` has answered without it; null while it is joined, just joined (WFE-420) or `/sync` has not answered. */
function leftRoom(state: AppState, win: WindowState): RoomLinesProps['left'] {
  const { accountKey, target } = win.ref;
  const account = accountKey === null ? undefined : state.matrix.get(accountKey);
  if (account === undefined || account.awaitingFirstSync || target === null) {
    return null;
  }
  return account.pending.has(target) || roomOf(state, win) !== null
    ? null
    : { roomId: target, name: win.title };
}

/** What {@link RoomScroll} draws: the window, its room and what the log shows of it. */
type RoomScrollProps = {
  readonly win: WindowState;
  readonly room: MatrixRoom | null;
  readonly content: RoomContent;
  readonly name: string | null;
};

/** The scrolling log of {@link RoomScrollProps.win}; it marks the room read while it is at the bottom. */
function RoomScroll({ win, room, content, name }: RoomScrollProps): JSX.Element {
  const state = useAppState();
  const leftOff = useLeftOff(content.fullyRead, content.items !== null);
  const history = useRoomHistory(win, room);
  const marks = roomMarks(room);
  const buffer = bufferFor(state, win.id);
  const onReact = useRoomReact(win);
  const [atBottom, setAtBottom] = useState(true);
  useReadMarkers(win, room, atBottom);
  return (
    <Scrollback
      label={name ?? win.title}
      onBottomChange={setAtBottom}
      onReachTop={history.reachTop}
    >
      <RoomLines
        key={marks.oldest}
        {...content}
        accountKey={win.ref.accountKey}
        beginning={marks.beginning}
        clockFormat={state.settings.clockFormat}
        density={win.display.density ?? 'lines'}
        focus={roomFocus(state, win)}
        fullyRead={leftOff}
        gap={marks.gap}
        labels={buffer.labels}
        left={leftRoom(state, win)}
        older={olderRoom(state, win)}
        onLoad={history.load}
        onReact={onReact}
        printed={buffer.lines}
        status={history.status}
        windowId={win.id}
      />
    </Scrollback>
  );
}

/** The log of the room window {@link win}. */
function RoomLog({ win }: { readonly win: WindowState }): JSX.Element {
  const state = useAppState();
  const { accountKey } = win.ref;
  const room = roomOf(state, win);
  const loaded = loadedRoom(state, win);
  const me = matrixUserId(state, accountKey);
  const name = room === null ? null : roomName(room.state, me);
  const content = useMemo(() => roomContent(room, me), [room, me]);
  useRoomTitle(win, name);
  useRoomLabels(win.id, content.items);
  return (
    <MatrixMediaProvider session={matrixMediaSession(state, accountKey)}>
      <div className={styles['room']}>
        <RoomActions win={win} />
        {loaded === null ? null : <MemberCount room={loaded.room} target={loaded.target} />}
        {room === null ? null : <ReplacedNotice room={room} windowId={win.id} />}
        {room === null ? null : <IdentityWarning accountKey={accountKey} room={room} />}
        <div className={styles['log']}>
          <RoomScroll content={content} name={name} room={room} win={win} />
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
