/**
 * The first line of a room that continues an older one (WFE-412): "Continued
 * from an older room" and a button that opens the old room, whose history is
 * read-only now (a replaced room refuses posts). It shows only when the
 * room's `m.room.create` names a predecessor the account is in (./olderRoom).
 */

import { useState } from 'react';
import type { JSX } from 'react';

import type { OlderRoom } from './olderRoom';
import styles from './RoomNotices.module.css';
import { useT } from '../../i18n/I18nProvider';
import type { ClockFormat } from '../../lib/time';
import { openRoom } from '../../state/roomWindow';
import { useAppDispatch } from '../../state/StateContext';
import { SystemLine } from '../../ui/SystemLine';

/** The line that continues {@link older}, which the account is in. */
export function PredecessorLine(props: {
  readonly older: OlderRoom;
  readonly clockFormat: ClockFormat;
}): JSX.Element {
  const t = useT();
  const dispatch = useAppDispatch();
  const [date] = useState(() => new Date());
  const { older } = props;
  return (
    <div className={styles['continued']}>
      <SystemLine
        clockFormat={props.clockFormat}
        date={date}
        level="info"
        text={t('features.room.continued')}
      />
      <button
        aria-label={t('features.room.continued_open_label')}
        className={styles['button']}
        onClick={() => {
          dispatch(openRoom(older.accountKey, older.roomId, 'here'));
        }}
        type="button"
      >
        {t('features.room.continued_open')}
      </button>
    </div>
  );
}
