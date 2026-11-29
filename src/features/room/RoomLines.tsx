/**
 * The lines inside a room window's log (WFE-367, WFE-370): the scrollback
 * notice at the top, the gap marker when events were skipped, then the
 * timeline's lines through the shared views in the window's density, then
 * whatever the client printed into the window (a refusal to send, say)
 * through the shared line view. A room `/sync` has not delivered yet shows
 * one "loading" line instead.
 */

import type { JSX } from 'react';

import { FocusedLine } from './FocusedLine';
import { GapNotice, NoticeLine, TopNotice, type NoticeProps } from './HistoryNotices';
import { isStateLine, replyOf, type RoomItem } from './roomItems';
import { useT } from '../../i18n/I18nProvider';
import type { ClockFormat } from '../../lib/time';
import type { Buffer } from '../../state/buffer';
import type { Density } from '../../state/settings';
import { LineView } from '../../views/LineView';
import { MatrixLineView } from '../../views/MatrixLineView';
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
  readonly density: Density;
  /** What the client printed into the window. */
  readonly printed: Buffer['lines'];
  /** The id of the event a hash route pointed the window at, drawn highlighted; null for none. */
  readonly focus: string | null;
  /** The window's label book: the short label of each message (WFE-385). */
  readonly labels: LabelBook;
};

/** The id the line of event {@link eventId} has in window {@link windowId}'s page, for a reply to jump to. */
function lineDomId(windowId: string, eventId: string): string {
  return `${windowId}:${eventId}`;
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
  'windowId' | 'accountKey' | 'density' | 'clockFormat' | 'labels'
> & {
  readonly item: RoomItem;
  readonly items: readonly RoomItem[];
};

/** One timeline line: a state line or a message, in the window's density. */
function ItemView(props: ItemViewProps): JSX.Element {
  const { item, items, windowId, accountKey, density, clockFormat, labels } = props;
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
      reply={replyOf(item, items)}
    />
  );
}

/** The log's lines. */
export function RoomLines(props: RoomLinesProps): JSX.Element {
  const { windowId, items, gap, accountKey, density, clockFormat, printed, focus, labels } = props;
  return (
    <>
      {items === null ? <LoadingLine clockFormat={clockFormat} /> : null}
      <TopNotice {...props} />
      {gap ? <GapNotice {...props} /> : null}
      {items?.map((item) => {
        const view = (
          <ItemView
            accountKey={accountKey}
            clockFormat={clockFormat}
            density={density}
            item={item}
            items={items}
            labels={labels}
            windowId={windowId}
          />
        );
        return (
          <div id={lineDomId(windowId, item.eventId)} key={item.eventId}>
            {item.eventId === focus ? <FocusedLine>{view}</FocusedLine> : view}
          </div>
        );
      })}
      {printed.map((line) => (
        <LineView key={line.key} line={line} windowId={windowId} />
      ))}
    </>
  );
}
