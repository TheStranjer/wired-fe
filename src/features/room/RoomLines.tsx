/**
 * The lines inside a room window's log (WFE-367): the gap marker when events
 * were skipped, then the timeline's lines through the shared views in the
 * window's density, then whatever the client printed into the window (a
 * refusal to send, say) through the shared line view. A room `/sync` has not
 * delivered yet shows one "loading" line instead. Read state (WFE-377) adds
 * two marks: a "new since you were here" divider under the line the room's
 * `m.fully_read` marker was on when the window showed the room, and "seen by
 * N" under the reader's own last message.
 */

import { Fragment, useState } from 'react';
import type { JSX } from 'react';

import { isStateLine, type RoomItem } from './roomItems';
import styles from './RoomWindow.module.css';
import type { SeenBy } from './seenBy';
import { SeenByMark } from './SeenByMark';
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
  /** The event the room's `m.fully_read` marker is on now; the divider keeps the one it had when the lines first showed. */
  readonly fullyRead: string | null;
  /** The reader's last message with who has seen it; null when nobody has. */
  readonly seen: SeenBy | null;
  readonly density: Density;
  readonly clockFormat: ClockFormat;
  /** What the client printed into the window. */
  readonly printed: Buffer['lines'];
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

/** The rule that says what follows is new since the reader was last here. */
function NewDivider(): JSX.Element {
  const t = useT();
  return <div className={styles['divider']}>{t('features.room.new_since')}</div>;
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

/** One line of the timeline: a state line, or a message in the window's density. */
function ItemView(props: RoomLinesProps & { readonly item: RoomItem }): JSX.Element {
  const { item, accountKey, clockFormat, density } = props;
  return isStateLine(item) ? (
    <MatrixStateLineView clockFormat={clockFormat} line={item} />
  ) : (
    <MatrixLineView
      accountKey={accountKey}
      clockFormat={clockFormat}
      density={density}
      line={item}
    />
  );
}

/** The timeline's lines with the divider and "seen by" among them. */
function TimelineLines(
  props: RoomLinesProps & { readonly items: readonly RoomItem[] },
): JSX.Element {
  const { items, seen, fullyRead } = props;
  const [left] = useState(fullyRead);
  return (
    <>
      {items.map((item, index) => (
        <Fragment key={item.eventId}>
          <ItemView {...props} item={item} />
          {item.eventId === left && index < items.length - 1 ? <NewDivider /> : null}
          {item.eventId === seen?.eventId ? <SeenByMark names={seen.names} /> : null}
        </Fragment>
      ))}
    </>
  );
}

/** The log's lines. */
export function RoomLines(props: RoomLinesProps): JSX.Element {
  const { windowId, items, gap, clockFormat, printed } = props;
  return (
    <>
      {items === null ? <LoadingLine clockFormat={clockFormat} /> : null}
      {gap ? <GapMarker /> : null}
      {items === null ? null : <TimelineLines {...props} items={items} />}
      {printed.map((line) => (
        <LineView key={line.key} line={line} windowId={windowId} />
      ))}
    </>
  );
}
