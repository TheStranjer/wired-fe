/**
 * The notice in the header of a room that was upgraded (WFE-412): "This room
 * has been replaced" and a button that runs `/join <new room> via <server of
 * the sender of the tombstone>` through the line runner (./useRoomLine), which
 * opens the new room when the account is in it already. Nothing for a room
 * without a tombstone.
 */

import type { JSX } from 'react';

import { joinReplacementLine } from './replacement';
import styles from './RoomNotices.module.css';
import { useRoomLine } from './useRoomLine';
import { useT } from '../../i18n/I18nProvider';
import { tombstone } from '../../state/matrixRoomInfo';
import type { MatrixRoom } from '../../state/matrixSyncRoom';

/** The notice for {@link room}, shown in the room window {@link windowId}. */
export function ReplacedNotice(props: {
  readonly windowId: string;
  readonly room: MatrixRoom;
}): JSX.Element | null {
  const t = useT();
  const run = useRoomLine(props.windowId);
  const gone = tombstone(props.room.state);
  if (gone === null) {
    return null;
  }
  return (
    <div className={styles['replaced']}>
      <span>{t('features.room.replaced')}</span>
      <button
        aria-label={t('features.room.replaced_join_label')}
        className={styles['button']}
        onClick={() => {
          run(joinReplacementLine(gone.replacementRoom, gone.sender));
        }}
        type="button"
      >
        {t('features.room.replaced_join')}
      </button>
    </div>
  );
}
