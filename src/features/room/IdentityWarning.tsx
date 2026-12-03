/**
 * The warning in an encrypted room's header when a joined member's identity
 * changed (WFE-401): a warning glyph and "A member's identity changed", as an
 * alert, until the reader verifies the member again or accepts the new
 * identity. It comes from the Olm machine's view of each member's identity
 * (`src/matrix/crypto/identityChange`) and is read again when the members or
 * the newest confirmed event change. Nothing for a room that is not encrypted, or when
 * the machine is not open.
 */

import { useEffect, useState } from 'react';
import type { JSX } from 'react';

import { newestSentEventId } from './newestEvent';
import styles from './RoomWindow.module.css';
import { useT } from '../../i18n/I18nProvider';
import { identityChanged } from '../../matrix/crypto/identityChange';
import { joined } from '../../state/matrixMembers';
import { isEncrypted } from '../../state/matrixRoomInfo';
import type { MatrixRoom } from '../../state/matrixSyncRoom';

/** The members of {@link room} as one string, empty when it is not encrypted or has none: what the machine is asked about. */
function membersKey(room: MatrixRoom): string {
  return isEncrypted(room.state) ? joined(room.members).join(' ') : '';
}

/** Whether a joined member of {@link room} changed identity, as the machine of {@link accountKey} says. */
function useIdentityChanged(accountKey: string | null, room: MatrixRoom): boolean {
  const key = membersKey(room);
  const newest = newestSentEventId(room);
  const [changed, setChanged] = useState(false);
  useEffect(() => {
    if (accountKey === null || key === '') {
      return undefined;
    }
    let current = true;
    void identityChanged(accountKey, key.split(' ')).then((answer) => {
      if (current) {
        setChanged(answer);
      }
    });
    return () => {
      current = false;
    };
  }, [accountKey, key, newest]);
  return changed && key !== '';
}

/** The warning for {@link room}, which {@link accountKey} is in; nothing while no member changed identity. */
export function IdentityWarning(props: {
  readonly accountKey: string | null;
  readonly room: MatrixRoom;
}): JSX.Element | null {
  const t = useT();
  const changed = useIdentityChanged(props.accountKey, props.room);
  if (!changed) {
    return null;
  }
  return (
    <div className={styles['identityChanged']} role="alert">
      <span aria-hidden="true">⚠</span> {t('features.room.identity_changed')}
    </div>
  );
}
