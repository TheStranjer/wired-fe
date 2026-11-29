/**
 * The lines inside a room window's log (WFE-367, WFE-370, WFE-382): the
 * scrollback notice at the top, the gap marker when events were skipped, then
 * the timeline's lines through the shared views in the window's density, then
 * whatever the client printed into the window (a refusal to send, say)
 * through the shared line view. A room `/sync` has not delivered yet shows
 * one "loading" line instead, and one the account has left the "no longer in
 * this room" line with its Join button.
 */

import type { JSX } from 'react';

import { FocusedLine } from './FocusedLine';
import { GapNotice, NoticeLine, TopNotice, type NoticeProps } from './HistoryNotices';
import { LeftLine } from './LeftLine';
import { isStateLine, type RoomItem } from './roomItems';
import { useT } from '../../i18n/I18nProvider';
import type { ClockFormat } from '../../lib/time';
import type { Buffer } from '../../state/buffer';
import type { Density } from '../../state/settings';
import { LineView } from '../../views/LineView';
import { MatrixLineView } from '../../views/MatrixLineView';
import type { ClickedReaction } from '../../views/MatrixReactions';
import { MatrixStateLineView } from '../../views/MatrixStateLineView';
import { type LabelBook, labelForId } from '../../windows/labels';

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
  /** The room's id and name when the account has left it (WFE-382); null otherwise. */
  readonly left: { readonly roomId: string; readonly name: string } | null;
  /** The window's label book: the `[a3]` of each message. */
  readonly labels: LabelBook;
  /** Called with the reaction chip clicked. */
  readonly onReact: (clicked: ClickedReaction) => void;
};

/** The one line a room shows until `/sync` has delivered it. */
function LoadingLine(props: { readonly clockFormat: ClockFormat }): JSX.Element {
  const t = useT();
  return (
    <NoticeLine clockFormat={props.clockFormat} level="info" text={t('features.room.loading')} />
  );
}

/** One timeline line: a state line or a message, in the window's density. */
function ItemView(
  props: Pick<RoomLinesProps, 'accountKey' | 'density' | 'clockFormat' | 'onReact'> & {
    readonly item: RoomItem;
    readonly label: string | undefined;
  },
): JSX.Element {
  const { item, accountKey, density, clockFormat, label, onReact } = props;
  return isStateLine(item) ? (
    <MatrixStateLineView clockFormat={clockFormat} line={item} />
  ) : (
    <MatrixLineView
      accountKey={accountKey}
      clockFormat={clockFormat}
      density={density}
      label={label}
      line={item}
      onReact={onReact}
    />
  );
}

/** The log's lines. */
export function RoomLines(props: RoomLinesProps): JSX.Element {
  const { windowId, accountKey, items, gap, density, clockFormat, printed, left, focus } = props;
  const { labels, onReact } = props;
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
      {items?.map((item) =>
        item.eventId === focus ? (
          <FocusedLine key={item.eventId}>
            <ItemView
              accountKey={accountKey}
              clockFormat={clockFormat}
              density={density}
              item={item}
              label={labelForId(labels, item.eventId)}
              onReact={onReact}
            />
          </FocusedLine>
        ) : (
          <ItemView
            accountKey={accountKey}
            clockFormat={clockFormat}
            density={density}
            item={item}
            key={item.eventId}
            label={labelForId(labels, item.eventId)}
            onReact={onReact}
          />
        ),
      )}
      {printed.map((line) => (
        <LineView key={line.key} line={line} windowId={windowId} />
      ))}
    </>
  );
}
