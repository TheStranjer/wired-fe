/**
 * The member count in a room window's header (WFE-379): the number of joined
 * members as a button that opens the room's members window, placed the way a
 * click on a nick is (decision 13): the primary button as configured, Ctrl or
 * Cmd as a float, Shift as a split, the middle button hidden.
 */

import type { JSX } from 'react';

import styles from './RoomWindow.module.css';
import { useT } from '../../i18n/I18nProvider';
import type { ClickModifiers } from '../../lib/clickModifiers';
import { memberCounts } from '../../state/matrixRoomMembers';
import type { MatrixRoom } from '../../state/matrixSyncRoom';
import { clickOpen } from '../../state/placementFromClick';
import { type RoomRef, roomMembersOpen } from '../../state/roomMembersWindow';
import { useAppDispatch, useAppState } from '../../state/StateContext';
import { onMiddleClick } from '../../ui/middleClick';

/** The count of {@link room}'s joined members, which opens the members window of {@link target}. */
export function MemberCount(props: {
  readonly target: RoomRef;
  readonly room: MatrixRoom;
}): JSX.Element {
  const { target, room } = props;
  const state = useAppState();
  const dispatch = useAppDispatch();
  const label = useT()('features.room.members', { count: memberCounts(room.state).joined });
  const open = (click: ClickModifiers): void => {
    dispatch(clickOpen(state.settings, roomMembersOpen(state, target), click));
  };
  return (
    <button
      className={styles['members']}
      type="button"
      onAuxClick={onMiddleClick(open)}
      onClick={open}
    >
      {label}
    </button>
  );
}
