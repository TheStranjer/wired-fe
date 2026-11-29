/**
 * The room members window (WFE-379, decision 13): who is in one Matrix room,
 * its target, as the groups Admins, Moderators, Members and Invited
 * (src/state/matrixMemberGroups). It fetches the full list when the roster
 * is partial (./useFullMembers) and says so while it does. A click on a member
 * runs `/whois @user:server` through the line runner (decision 6, ../../views/useRunLine),
 * so the mouse and the command line do the same thing; what that command
 * refuses is said under the list.
 */

import type { JSX } from 'react';

import { MemberGroupList } from './MemberGroupList';
import styles from './RoomMembers.module.css';
import { useFullMembers } from './useFullMembers';
import { useT } from '../../i18n/I18nProvider';
import { memberGroups } from '../../state/matrixMemberGroups';
import { type LoadedRoom, loadedRoom } from '../../state/roomMembersWindow';
import { useAppState } from '../../state/StateContext';
import { useRunLine } from '../../views/useRunLine';

/** The groups of {@link room} and the status of the roster, for the window of {@link target}. */
function Members({ target, room, presence }: LoadedRoom): JSX.Element {
  const t = useT();
  const failure = useFullMembers(target, room.members.complete);
  const { run, refusal } = useRunLine();
  return (
    <div className={styles['pane']}>
      {room.members.complete ? null : (
        <p className={failure === null ? styles['notice'] : styles['error']}>
          {failure === null
            ? t('features.room_members.loading')
            : t('features.room_members.failed', { reason: failure })}
        </p>
      )}
      {memberGroups(room, presence).map((group) => (
        <MemberGroupList
          key={group.name}
          group={group}
          onSelect={(userId) => {
            run(`/whois ${userId}`);
          }}
        />
      ))}
      {refusal === null ? null : <p className={styles['error']}>{refusal}</p>}
    </div>
  );
}

/** The members window {@link windowId}: the members of its room, or a notice when the room is not there. */
export function RoomMembersWindow({ windowId }: { readonly windowId: string }): JSX.Element {
  const state = useAppState();
  const t = useT();
  const win = state.windows.windows.find((candidate) => candidate.id === windowId);
  const loaded = win === undefined ? null : loadedRoom(state, win);
  if (loaded === null) {
    return <p className={styles['notice']}>{t('features.room_members.no_room')}</p>;
  }
  return <Members {...loaded} />;
}
