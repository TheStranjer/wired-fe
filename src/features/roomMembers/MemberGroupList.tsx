/**
 * One group of the room members window (WFE-379): a heading over a list whose
 * rows are buttons, each showing a member's name, their user id and, when
 * `/sync` reported one, their presence as a dot. A click asks for that user's
 * whois; what that means is the window's business.
 */

import type { JSX } from 'react';

import styles from './RoomMembers.module.css';
import { useT } from '../../i18n/I18nProvider';
import type { MessageKey } from '../../i18n/messages';
import type { MemberGroup, MemberGroupName, MemberRow } from '../../state/matrixMemberGroups';
import { PresenceDot } from '../../ui/PresenceDot';

/** The heading each group wears. */
const HEADINGS: Record<MemberGroupName, MessageKey> = {
  admins: 'features.room_members.admins',
  moderators: 'features.room_members.moderators',
  members: 'features.room_members.members',
  invited: 'features.room_members.invited',
};

/** One member's button. */
function MemberButton(props: {
  readonly row: MemberRow;
  readonly onSelect: (userId: string) => void;
}): JSX.Element {
  const { row, onSelect } = props;
  return (
    <button
      className={styles['row']}
      type="button"
      onClick={() => {
        onSelect(row.userId);
      }}
    >
      <span className={styles['name']}>{row.name}</span>
      {row.name === row.userId ? null : <span className={styles['userId']}>{row.userId}</span>}
      {row.presence === null ? null : <PresenceDot presence={row.presence} />}
    </button>
  );
}

/** The heading and the rows of {@link group}. */
export function MemberGroupList(props: {
  readonly group: MemberGroup;
  readonly onSelect: (userId: string) => void;
}): JSX.Element {
  const { group, onSelect } = props;
  const title = useT()(HEADINGS[group.name]);
  return (
    <div>
      <p className={styles['heading']}>{title}</p>
      <ul aria-label={title} className={styles['list']}>
        {group.rows.map((row) => (
          <li key={row.userId}>
            <MemberButton row={row} onSelect={onSelect} />
          </li>
        ))}
      </ul>
    </div>
  );
}
