/**
 * The action bar of a room window (WFE-372, decision 6): Leave, which runs
 * `/part` through the line runner (./useRoomLeave), so the click, the hotkey
 * and the command are one path.
 */

import type { JSX } from 'react';

import styles from './RoomWindow.module.css';
import { useRoomLeave } from './useRoomLeave';
import { useT } from '../../i18n/I18nProvider';
import type { WindowState } from '../../windows/model';

/** The actions of the room window {@link win}. */
export function RoomActions({ win }: { readonly win: WindowState }): JSX.Element {
  const t = useT();
  const leave = useRoomLeave(win);
  return (
    <div aria-label={t('features.room.actions')} className={styles['actions']} role="toolbar">
      <button
        aria-label={t('features.room.leave_label')}
        className={styles['action']}
        onClick={leave}
        type="button"
      >
        {t('features.room.leave')}
      </button>
    </div>
  );
}
