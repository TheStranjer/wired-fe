/**
 * The rows of the rooms window (WFE-368): a joined room, a button that opens
 * its window and shows its unread count and a mark when something mentions
 * the user; and an invite, with its Accept and Decline buttons. The click
 * (plain, Ctrl or Cmd, Shift, middle) goes to the caller, which places the
 * window it opens.
 */

import type { JSX } from 'react';

import type { InviteRow, RoomRow } from './roomList';
import styles from './RoomsWindow.module.css';
import { useT } from '../../i18n/I18nProvider';
import type { ClickModifiers } from '../../lib/clickModifiers';
import { onMiddleClick } from '../../ui/middleClick';

/** The marks after a room's name: the unread count, and `!` when it mentions the user. */
function Marks({ row }: { readonly row: RoomRow }): JSX.Element {
  return (
    <>
      {row.unread > 0 && (
        <span aria-hidden="true" className={styles['unread']}>
          {row.unread}
        </span>
      )}
      {row.highlight && (
        <span aria-hidden="true" className={styles['highlight']}>
          !
        </span>
      )}
    </>
  );
}

/** One joined room: its name and marks, as a button that reports the click. */
export function RoomItem(props: {
  readonly row: RoomRow;
  readonly onOpen: (row: RoomRow, click: ClickModifiers) => void;
}): JSX.Element {
  const { row, onOpen } = props;
  const t = useT();
  const open = (click: ClickModifiers): void => {
    onOpen(row, click);
  };
  const label = t('features.rooms.row_label', {
    name: row.name,
    unread: row.unread,
    highlight: row.highlight ? 'yes' : 'no',
    replaced: row.replaced ? 'yes' : 'no',
  });
  return (
    <li className={styles['item']}>
      <button
        aria-label={label}
        className={styles['open']}
        onAuxClick={onMiddleClick(open)}
        onClick={open}
        type="button"
      >
        <span className={styles['name']}>{row.name}</span>
        {row.replaced && <span className={styles['dim']}>{t('features.rooms.replaced')}</span>}
        <Marks row={row} />
      </button>
    </li>
  );
}

/** One invite: the room's name, who sent it, and the two answers. */
export function InviteItem(props: {
  readonly invite: InviteRow;
  readonly onAccept: (invite: InviteRow) => void;
  readonly onDecline: (invite: InviteRow) => void;
}): JSX.Element {
  const { invite, onAccept, onDecline } = props;
  const t = useT();
  return (
    <li className={styles['item']}>
      <span className={styles['name']}>{invite.name}</span>
      {invite.inviter !== '' && (
        <span className={styles['dim']}>
          {t('features.rooms.invited_by', { inviter: invite.inviter })}
        </span>
      )}
      <button
        aria-label={t('features.rooms.accept_label', { name: invite.name })}
        className={styles['answer']}
        onClick={() => {
          onAccept(invite);
        }}
        type="button"
      >
        {t('features.rooms.accept')}
      </button>
      <button
        aria-label={t('features.rooms.decline_label', { name: invite.name })}
        className={styles['answer']}
        onClick={() => {
          onDecline(invite);
        }}
        type="button"
      >
        {t('features.rooms.decline')}
      </button>
    </li>
  );
}
