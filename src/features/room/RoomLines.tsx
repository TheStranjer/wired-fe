/**
 * The lines inside a room window's log (WFE-367): the gap marker when events
 * were skipped, then the timeline's lines through the shared views in the
 * window's density, then whatever the client printed into the window (the
 * "sending is not available yet" line) through the shared line view. A room
 * `/sync` has not delivered yet shows one "loading" line instead, and one the
 * account has left the "no longer in this room" line with its Join button.
 */

import { useState } from 'react';
import type { JSX } from 'react';

import { LeftLine } from './LeftLine';
import { isStateLine, type RoomItem } from './roomItems';
import styles from './RoomWindow.module.css';
import { useT } from '../../i18n/I18nProvider';
import type { ClockFormat } from '../../lib/time';
import type { Buffer } from '../../state/buffer';
import type { Density } from '../../state/settings';
import { SystemLine } from '../../ui/SystemLine';
import { LineView } from '../../views/LineView';
import { MatrixLineView } from '../../views/MatrixLineView';
import { MatrixStateLineView } from '../../views/MatrixStateLineView';

/** What {@link RoomLines} draws. */
export type RoomLinesProps = {
  readonly windowId: string;
  readonly accountKey: string | null;
  /** The timeline's lines; null while the room has not been synced. */
  readonly items: readonly RoomItem[] | null;
  /** Whether events were skipped before the newest run. */
  readonly gap: boolean;
  readonly density: Density;
  readonly clockFormat: ClockFormat;
  /** What the client printed into the window. */
  readonly printed: Buffer['lines'];
  /** The room's id and name when the account has left it (WFE-382); null otherwise. */
  readonly left: { readonly roomId: string; readonly name: string } | null;
};

/** The inert "…" that marks skipped events. */
function GapMarker(): JSX.Element {
  const t = useT();
  return (
    <div className={styles['gap']}>
      <span aria-hidden="true">…</span>
      <span className={styles['visuallyHidden']}>{t('features.room.gap')}</span>
    </div>
  );
}

/** The one line a room shows until `/sync` has delivered it. */
function LoadingLine(props: { readonly clockFormat: ClockFormat }): JSX.Element {
  const [date] = useState(() => new Date());
  const t = useT();
  return (
    <SystemLine
      clockFormat={props.clockFormat}
      date={date}
      level="info"
      text={t('features.room.loading')}
    />
  );
}

/** The log's lines. */
export function RoomLines(props: RoomLinesProps): JSX.Element {
  const { windowId, accountKey, items, gap, density, clockFormat, printed, left } = props;
  return (
    <>
      {items === null && left === null ? <LoadingLine clockFormat={clockFormat} /> : null}
      {left === null ? null : (
        <LeftLine
          accountKey={accountKey}
          clockFormat={clockFormat}
          name={left.name}
          roomId={left.roomId}
        />
      )}
      {gap ? <GapMarker /> : null}
      {items?.map((item) =>
        isStateLine(item) ? (
          <MatrixStateLineView clockFormat={clockFormat} key={item.eventId} line={item} />
        ) : (
          <MatrixLineView
            accountKey={accountKey}
            clockFormat={clockFormat}
            density={density}
            key={item.eventId}
            line={item}
          />
        ),
      )}
      {printed.map((line) => (
        <LineView key={line.key} line={line} windowId={windowId} />
      ))}
    </>
  );
}
