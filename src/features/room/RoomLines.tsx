/**
 * The lines inside a room window's log (WFE-367, WFE-370, WFE-377, WFE-382): the
 * scrollback notice at the top, the gap marker when events were skipped, then
 * the timeline's lines through the shared views in the window's density, then
 * whatever the client printed into the window (a refusal to send, say)
 * through the shared line view. A room `/sync` has not delivered yet shows
 * one "loading" line instead, and one the account has left the "no longer in
 * this room" line with its Join button. Read state adds two marks: a "new
 * since you were here" divider under the line the room's `m.fully_read` marker
 * was on when the window showed the room, and "seen by N" under the reader's
 * own last message.
 */

import type { JSX } from 'react';

import { FocusedLine } from './FocusedLine';
import { GapNotice, NoticeLine, TopNotice, type NoticeProps } from './HistoryNotices';
import { LeftLine } from './LeftLine';
import { isStateLine, replyOf, type RoomItem } from './roomItems';
import styles from './RoomWindow.module.css';
import type { SeenBy } from './seenBy';
import { SeenByMark } from './SeenByMark';
import { useT } from '../../i18n/I18nProvider';
import type { ClockFormat } from '../../lib/time';
import type { Buffer } from '../../state/buffer';
import type { Density } from '../../state/settings';
import { LineView } from '../../views/LineView';
import { MatrixLineView } from '../../views/MatrixLineView';
import type { ClickedReaction } from '../../views/MatrixReactions';
import { MatrixStateLineView } from '../../views/MatrixStateLineView';
import { labelForId, type LabelBook } from '../../windows/labels';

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
  /** The id of the event a hash route pointed the window at, drawn highlighted; null for none. */
  readonly focus: string | null;
  /** The room's id and name when the account has left it (WFE-382); null otherwise. */
  readonly left: { readonly roomId: string; readonly name: string } | null;
  /** The window's label book: the short label of each message (WFE-385). */
  readonly labels: LabelBook;
  /** Called with the reaction chip clicked (WFE-386). */
  readonly onReact: (clicked: ClickedReaction) => void;
};

/** The id the line of event {@link eventId} has in window {@link windowId}'s page, for a reply to jump to. */
function lineDomId(windowId: string, eventId: string): string {
  return `${windowId}:${eventId}`;
}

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

/** What {@link ItemView} needs besides the line: the window's settings and the lines a reply may answer. */
type ItemViewProps = Pick<
  RoomLinesProps,
  'windowId' | 'accountKey' | 'density' | 'clockFormat' | 'labels' | 'onReact'
> & {
  readonly item: RoomItem;
  readonly items: readonly RoomItem[];
};

/** One timeline line: a state line or a message, in the window's density. */
function ItemView(props: ItemViewProps): JSX.Element {
  const { item, items, windowId, accountKey, density, clockFormat, labels, onReact } = props;
  const jump = (eventId: string): void => {
    document.getElementById(lineDomId(windowId, eventId))?.scrollIntoView({ block: 'center' });
  };
  return isStateLine(item) ? (
    <MatrixStateLineView clockFormat={clockFormat} line={item} />
  ) : (
    <MatrixLineView
      accountKey={accountKey}
      clockFormat={clockFormat}
      density={density}
      label={labelForId(labels, item.eventId) ?? null}
      line={item}
      onJump={jump}
      onReact={onReact}
      reply={replyOf(item, items)}
    />
  );
}

/** One line of the timeline with the divider and "seen by" that go under it. */
function TimelineLine(
  props: Pick<
    RoomLinesProps,
    | 'windowId'
    | 'accountKey'
    | 'density'
    | 'clockFormat'
    | 'labels'
    | 'onReact'
    | 'fullyRead'
    | 'seen'
    | 'focus'
  > & { readonly item: RoomItem; readonly items: readonly RoomItem[]; readonly last: boolean },
): JSX.Element {
  const { item, last, seen, fullyRead, focus, windowId } = props;
  const line = (
    <ItemView
      accountKey={props.accountKey}
      clockFormat={props.clockFormat}
      density={props.density}
      item={item}
      items={props.items}
      labels={props.labels}
      onReact={props.onReact}
      windowId={windowId}
    />
  );
  return (
    <>
      <div id={lineDomId(windowId, item.eventId)}>
        {item.eventId === focus ? <FocusedLine>{line}</FocusedLine> : line}
      </div>
      {item.eventId === fullyRead && !last ? <NewDivider /> : null}
      {item.eventId === seen?.eventId ? <SeenByMark names={seen.names} /> : null}
    </>
  );
}

/** The timeline's lines with the divider and "seen by" among them. */
function TimelineLines(
  props: RoomLinesProps & { readonly items: readonly RoomItem[] },
): JSX.Element {
  const { items, windowId, accountKey, density, clockFormat, labels, fullyRead, seen, focus } =
    props;
  const { onReact } = props;
  return (
    <>
      {items.map((item, index) => (
        <TimelineLine
          accountKey={accountKey}
          clockFormat={clockFormat}
          density={density}
          focus={focus}
          fullyRead={fullyRead}
          item={item}
          items={items}
          key={item.eventId}
          labels={labels}
          last={index === items.length - 1}
          onReact={onReact}
          seen={seen}
          windowId={windowId}
        />
      ))}
    </>
  );
}

/** The log's lines. */
export function RoomLines(props: RoomLinesProps): JSX.Element {
  const { windowId, accountKey, items, gap, clockFormat, printed, left } = props;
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
      <TopNotice {...props} />
      {gap ? <GapNotice {...props} /> : null}
      {items === null ? null : <TimelineLines {...props} items={items} />}
      {printed.map((line) => (
        <LineView key={line.key} line={line} windowId={windowId} />
      ))}
    </>
  );
}
