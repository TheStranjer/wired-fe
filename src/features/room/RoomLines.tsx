/**
 * The lines inside a room window's log (WFE-367, WFE-370): the scrollback
 * notice at the top, the gap marker when events were skipped, then the
 * timeline's lines through the shared views in the window's density, then
 * whatever the client printed into the window (a refusal to send, say)
 * through the shared line view. A room `/sync` has not delivered yet shows
 * one "loading" line instead.
 */

import type { JSX } from 'react';

import { GapNotice, NoticeLine, TopNotice, type NoticeProps } from './HistoryNotices';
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

/** The log's lines. */
export function RoomLines(props: RoomLinesProps): JSX.Element {
  const { windowId, accountKey, items, gap, density, clockFormat, printed } = props;
  const { labels, onReact } = props;
  return (
    <>
      {items === null ? <LoadingLine clockFormat={clockFormat} /> : null}
      <TopNotice {...props} />
      {gap ? <GapNotice {...props} /> : null}
      {items?.map((item) =>
        isStateLine(item) ? (
          <MatrixStateLineView clockFormat={clockFormat} key={item.eventId} line={item} />
        ) : (
          <MatrixLineView
            accountKey={accountKey}
            clockFormat={clockFormat}
            density={density}
            key={item.eventId}
            label={labelForId(labels, item.eventId)}
            line={item}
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
