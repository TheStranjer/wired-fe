/**
 * The lines of a room window's log that speak about its scrollback (WFE-370):
 * at the top, "Loading earlier messages…", the failure with its retry, or
 * "Beginning of the room" once the server has nothing older; at the gap, the
 * "…" button that fills it, or the same loading and failure lines while it
 * fills. Presentational: what the buttons do is ./useRoomHistory's.
 */

import { useState } from 'react';
import type { JSX } from 'react';

import styles from './RoomWindow.module.css';
import type { HistoryStatus } from './useRoomHistory';
import { useT } from '../../i18n/I18nProvider';
import type { ClockFormat } from '../../lib/time';
import type { PagingMode } from '../../state/matrixPaging';
import { SystemLine } from '../../ui/SystemLine';

/** What the notices draw and ask. */
export type NoticeProps = {
  readonly status: HistoryStatus;
  readonly clockFormat: ClockFormat;
  /** Asks to page in {@link PagingMode}. */
  readonly onLoad: (mode: PagingMode) => void;
};

/** One client line, stamped when it first shows. */
function NoticeLine(props: {
  readonly clockFormat: ClockFormat;
  readonly level: 'info' | 'error';
  readonly text: string;
}): JSX.Element {
  const [date] = useState(() => new Date());
  return (
    <SystemLine clockFormat={props.clockFormat} date={date} level={props.level} text={props.text} />
  );
}

/** The one line a room shows until `/sync` has delivered it. */
export function LoadingLine(props: { readonly clockFormat: ClockFormat }): JSX.Element {
  const t = useT();
  return (
    <NoticeLine clockFormat={props.clockFormat} level="info" text={t('features.room.loading')} />
  );
}

/** The loading line of a request that is out, or the failure line of one that failed, with its retry. */
function Progress(props: NoticeProps): JSX.Element {
  const t = useT();
  const { status, clockFormat, onLoad } = props;
  if (status.phase === 'loading') {
    return (
      <NoticeLine clockFormat={clockFormat} level="info" text={t('features.room.loading_older')} />
    );
  }
  return (
    <div className={styles['notice']}>
      <NoticeLine
        clockFormat={clockFormat}
        level="error"
        text={t('features.room.history_failed')}
      />
      <button
        className={styles['retry']}
        onClick={() => {
          onLoad(status.mode);
        }}
        type="button"
      >
        {t('features.room.retry')}
      </button>
    </div>
  );
}

/** Whether {@link status} is a request of {@link mode} that is out or failed. */
function busyWith(status: HistoryStatus, mode: PagingMode): boolean {
  return status.phase !== 'idle' && status.mode === mode;
}

/** The top of the log: older events loading or failed, else the beginning of the room when it is. */
export function TopNotice(
  props: NoticeProps & { readonly beginning: boolean },
): JSX.Element | null {
  const t = useT();
  if (busyWith(props.status, 'older')) {
    return <Progress {...props} />;
  }
  return props.beginning ? (
    <NoticeLine clockFormat={props.clockFormat} level="info" text={t('features.room.beginning')} />
  ) : null;
}

/** Where events were skipped: the button that fills the gap, or its progress. */
export function GapNotice(props: NoticeProps): JSX.Element {
  const t = useT();
  if (busyWith(props.status, 'gap')) {
    return <Progress {...props} />;
  }
  return (
    <button
      aria-label={t('features.room.gap')}
      className={styles['gap']}
      onClick={() => {
        props.onLoad('gap');
      }}
      type="button"
    >
      <span aria-hidden="true">…</span>
    </button>
  );
}
