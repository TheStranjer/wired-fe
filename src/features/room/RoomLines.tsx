/**
 * The lines inside a room window's log (WFE-367, WFE-370, WFE-377): the
 * scrollback notice at the top, the gap marker when events were skipped, then
 * the timeline's lines through the shared views in the window's density, then
 * whatever the client printed into the window (a refusal to send, say)
 * through the shared line view. A room `/sync` has not delivered yet shows
 * one "loading" line instead. Read state adds two marks: a "new since you were
 * here" divider under the line the room's `m.fully_read` marker was on when the
 * window showed the room, and "seen by N" under the reader's own last message.
 */

import { Fragment } from 'react';
import type { JSX } from 'react';

import { GapNotice, NoticeLine, TopNotice, type NoticeProps } from './HistoryNotices';
import { isStateLine, type RoomItem } from './roomItems';
import styles from './RoomWindow.module.css';
import type { SeenBy } from './seenBy';
import { SeenByMark } from './SeenByMark';
import { useT } from '../../i18n/I18nProvider';
import type { ClockFormat } from '../../lib/time';
import type { Buffer } from '../../state/buffer';
import type { Density } from '../../state/settings';
import { LineView } from '../../views/LineView';
import { MatrixLineView } from '../../views/MatrixLineView';
import { MatrixStateLineView } from '../../views/MatrixStateLineView';

/** What {@link RoomLines} draws. */
export type RoomLinesProps = NoticeProps & {
  readonly windowId: string;
  readonly accountKey: string | null;
  /** The timeline's lines; null while the room has not been synced. */
  readonly items: readonly RoomItem[] | null;
  /** Whether events were skipped before the newest run. */
  readonly gap: boolean;
  /** Whether the timeline starts at the first event of the room. */
  readonly beginning: boolean;
  /** The event the divider goes under: where the reader left off (./useLeftOff); null for none. */
  readonly fullyRead: string | null;
  /** The reader's last message with who has seen it; null when nobody has. */
  readonly seen: SeenBy | null;
  readonly density: Density;
  /** What the client printed into the window. */
  readonly printed: Buffer['lines'];
};

/** The rule that says what follows is new since the reader was last here. */
function NewDivider(): JSX.Element {
  const t = useT();
  return <div className={styles['divider']}>{t('features.room.new_since')}</div>;
}

/** The one line a room shows until `/sync` has delivered it. */
function LoadingLine(props: { readonly clockFormat: ClockFormat }): JSX.Element {
  const t = useT();
  return (
    <NoticeLine clockFormat={props.clockFormat} level="info" text={t('features.room.loading')} />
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
  return (
    <>
      {items.map((item, index) => (
        <Fragment key={item.eventId}>
          <ItemView {...props} item={item} />
          {item.eventId === fullyRead && index < items.length - 1 ? <NewDivider /> : null}
          {item.eventId === seen?.eventId ? <SeenByMark names={seen.names} /> : null}
        </Fragment>
      ))}
    </>
  );
}

/** The log's lines. */
export function RoomLines(props: RoomLinesProps): JSX.Element {
  const { windowId, items, gap, clockFormat, printed } = props;  return (
    <>
      {items === null ? <LoadingLine clockFormat={clockFormat} /> : null}
      <TopNotice {...props} />
      {gap ? <GapNotice {...props} /> : null}
      {items === null ? null : <TimelineLines {...props} items={items} />}
      {printed.map((line) => (
        <LineView key={line.key} line={line} windowId={windowId} />
      ))}
    </>
  );
}
