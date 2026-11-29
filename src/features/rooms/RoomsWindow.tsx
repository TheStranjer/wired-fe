/**
 * The rooms window (WFE-368, decision 13): one Matrix account's invites,
 * direct messages and other rooms, filled by the sync loop. A room row opens
 * that room's window the way a click on a nick does, placed by the modifier
 * held (src/state/placementFromClick); an invite answers with Accept or
 * Decline. With nothing to list it says so, dimly.
 */

import type { JSX } from 'react';

import { InviteItem, RoomItem } from './RoomItems';
import { type RoomGroups, roomGroups } from './roomList';
import styles from './RoomsWindow.module.css';
import { useInviteAnswers } from './useInviteAnswers';
import { useT } from '../../i18n/I18nProvider';
import type { MessageKey } from '../../i18n/messages';
import { clickOpen } from '../../state/placementFromClick';
import { roomWindowOpen } from '../../state/roomsWindow';
import { accountByKey } from '../../state/selectors';
import { useAppDispatch, useAppState } from '../../state/StateContext';

/** A heading over one group's list. */
function Group(props: {
  readonly heading: MessageKey;
  readonly children: readonly JSX.Element[];
}): JSX.Element | null {
  const t = useT();
  if (props.children.length === 0) {
    return null;
  }
  return (
    <section aria-label={t(props.heading)} className={styles['group']}>
      <p className={styles['heading']}>{t(props.heading)}</p>
      <ul className={styles['list']}>{props.children}</ul>
    </section>
  );
}

/** The three groups of {@link accountKey}'s rooms. */
function Groups(props: { readonly accountKey: string; readonly groups: RoomGroups }): JSX.Element {
  const { accountKey, groups } = props;
  const { settings } = useAppState();
  const dispatch = useAppDispatch();
  const answers = useInviteAnswers(accountKey);
  const rooms = (rows: RoomGroups['rooms']): readonly JSX.Element[] =>
    rows.map((row) => (
      <RoomItem
        key={row.roomId}
        row={row}
        onOpen={(opened, click) => {
          const open = roomWindowOpen(accountKey, opened.roomId, opened.name);
          dispatch(clickOpen(settings, open, click));
        }}
      />
    ));
  return (
    <>
      <Group heading="features.rooms.invites">
        {groups.invites.map((invite) => (
          <InviteItem
            key={invite.roomId}
            invite={invite}
            onAccept={answers.accept}
            onDecline={answers.decline}
          />
        ))}
      </Group>
      <Group heading="features.rooms.direct">{rooms(groups.direct)}</Group>
      <Group heading="features.rooms.rooms">{rooms(groups.rooms)}</Group>
    </>
  );
}

/** Whether {@link groups} lists nothing at all. */
function isEmpty(groups: RoomGroups): boolean {
  return groups.invites.length + groups.direct.length + groups.rooms.length === 0;
}

/** The rooms window of the account its ref names. */
export function RoomsWindow({ windowId }: { readonly windowId: string }): JSX.Element {
  const state = useAppState();
  const t = useT();
  const accountKey = state.windows.windows.find((win) => win.id === windowId)?.ref.accountKey;
  if (typeof accountKey !== 'string') {
    return <p className={styles['notice']}>{t('features.rooms.empty')}</p>;
  }
  const me = accountByKey(state, accountKey)?.matrix?.userId ?? '';
  const groups = roomGroups(state.matrix.get(accountKey), me);
  if (isEmpty(groups)) {
    return <p className={styles['notice']}>{t('features.rooms.empty')}</p>;
  }
  return <Groups accountKey={accountKey} groups={groups} />;
}
