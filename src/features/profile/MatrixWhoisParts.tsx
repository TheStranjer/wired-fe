/**
 * The lines of a Matrix whois (WFE-379) that come from what the client already
 * knows: the presence `/sync` reported and the rooms the viewer shares with the
 * user, named as the viewer's rooms are.
 */

import type { JSX } from 'react';

import styles from './MatrixWhois.module.css';
import type { PresenceState } from '../../api/matrix/presence';
import { useT } from '../../i18n/I18nProvider';
import type { SharedRoom } from '../../state/matrixWhois';

/** The presence line: the state in words, or that it is not known. */
export function PresenceLine(props: { readonly presence: PresenceState | null }): JSX.Element {
  const t = useT();
  const { presence } = props;
  return (
    <p className={styles['line']}>
      {presence === null
        ? t('features.profile.presence_unknown')
        : t('features.profile.presence', { state: presence })}
    </p>
  );
}

/** The rooms {@link rooms} the viewer shares with the user, or a line saying there are none. */
export function SharedRooms(props: { readonly rooms: readonly SharedRoom[] }): JSX.Element {
  const t = useT();
  const { rooms } = props;
  if (rooms.length === 0) {
    return <p className={styles['line']}>{t('features.profile.no_shared_rooms')}</p>;
  }
  const label = t('features.profile.shared_rooms');
  return (
    <>
      <p className={styles['line']}>{label}</p>
      <ul aria-label={label} className={styles['rooms']}>
        {rooms.map((room) => (
          <li key={room.roomId}>{room.name}</li>
        ))}
      </ul>
    </>
  );
}
