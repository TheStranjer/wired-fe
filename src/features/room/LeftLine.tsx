/**
 * The line a room window shows once the account is no longer in its room
 * (WFE-382): the window was arranged on purpose, so it stays and says so,
 * with a Join button that goes back in (./useRejoin).
 */

import { useState } from 'react';
import type { JSX } from 'react';

import styles from './RoomWindow.module.css';
import { useRejoin } from './useRejoin';
import { useT } from '../../i18n/I18nProvider';
import type { ClockFormat } from '../../lib/time';
import { SystemLine } from '../../ui/SystemLine';

/** What {@link LeftLine} needs to say and to rejoin. */
export type LeftLineProps = {
  readonly accountKey: string | null;
  readonly roomId: string;
  /** What the room is called: the window's title. */
  readonly name: string;
  readonly clockFormat: ClockFormat;
};

/** "You are no longer in this room" and the button that joins it again. */
export function LeftLine(props: LeftLineProps): JSX.Element {
  const { accountKey, roomId, name, clockFormat } = props;
  const [date] = useState(() => new Date());
  const t = useT();
  const rejoin = useRejoin(accountKey, roomId, name);
  return (
    <div className={styles['left']}>
      <SystemLine
        clockFormat={clockFormat}
        date={date}
        level="info"
        text={t('features.room.left')}
      />
      <button
        aria-label={t('features.room.join_label', { name })}
        className={styles['join']}
        onClick={rejoin}
        type="button"
      >
        {t('features.room.join')}
      </button>
    </div>
  );
}
