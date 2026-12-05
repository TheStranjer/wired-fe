/**
 * A window's scrollback with what is new to its reader (decision 21): the
 * divider among the rows, the jump button over them, and the scrollback's
 * reports back to the reducer. Reaching the top asks for older history. The
 * caller draws the rows; a row may stand for several lines (a grouped card).
 */
import { useEffect } from 'react';
import type { JSX } from 'react';

import styles from './FreshScrollback.module.css';
import type { Buffer, LineData } from '../state/buffer';
import { belowMark, dividerMark } from '../state/bufferFresh';
import { bufferFor } from '../state/selectors';
import { useAppDispatch, useAppState } from '../state/StateContext';
import { JumpNew } from '../ui/JumpNew';
import { NewDivider } from '../ui/NewDivider';
import { Scrollback } from '../ui/Scrollback';
import type { ScrollTracking } from '../ui/useScrollTracking';

/** One thing drawn in the scrollback. */
export type Row = {
  /** The key of the buffer line the row sits at: a group's is its newest member's. */
  readonly at: string;
  /** What is drawn, keyed. */
  readonly element: JSX.Element;
};

/** Props of {@link FreshScrollback}. */
type FreshScrollbackProps = {
  readonly windowId: string;
  /** Accessible name of the log region. */
  readonly label: string;
  /** The rows, oldest first. */
  readonly rows: readonly Row[];
  /** The window's reading place link (decision 22); absent where none is kept. */
  readonly tracking?: ScrollTracking | undefined;
};

/** The index of the first row at or below the line {@link key}; -1 without that line. */
function rowFrom(
  lines: readonly LineData[],
  rows: readonly Row[],
  key: string | undefined,
): number {
  const from = lines.findIndex((line) => line.key === key);
  if (from === -1) {
    return -1;
  }
  const below = new Set(lines.slice(from).map((line) => line.key));
  return rows.findIndex((row) => below.has(row.at));
}

/** The rows, with the "new" divider and the last jump's target in their places. */
function marked(buffer: Buffer, rows: readonly Row[]): readonly JSX.Element[] {
  const divider = dividerMark(buffer);
  const above = rowFrom(buffer.lines, rows, divider?.key);
  const target = rowFrom(buffer.lines, rows, buffer.fresh?.jump?.key);
  return rows.flatMap((row, index) => [
    ...(index === target ? [<div aria-hidden="true" data-jump-target="" key="jump-target" />] : []),
    ...(index === above && divider !== null
      ? [<NewDivider count={divider.count} key="new-divider" />]
      : []),
    row.element,
  ]);
}

/** The scrollback of window {@link FreshScrollbackProps.windowId}, new posts marked. */
export function FreshScrollback(props: FreshScrollbackProps): JSX.Element {
  const { windowId, label, rows, tracking } = props;
  const dispatch = useAppDispatch();
  const buffer = bufferFor(useAppState(), windowId);
  // A scrollback mounts at the bottom, wherever the reader was when it last went.
  useEffect(() => {
    dispatch({ type: 'readerAway', windowId, away: false });
  }, [windowId, dispatch]);
  return (
    <div className={styles['frame']}>
      <Scrollback
        key={windowId}
        jumpSeq={buffer.fresh?.jump?.seq}
        label={label}
        onFollowChange={(following): void => {
          dispatch({ type: 'readerAway', windowId, away: !following });
        }}
        onReachTop={(): void => {
          dispatch({ type: 'requestOlder', windowId });
        }}
        tracking={tracking}
      >
        {marked(buffer, rows)}
      </Scrollback>
      <JumpNew
        key={`jump:${windowId}`}
        count={belowMark(buffer)?.count ?? 0}
        onJump={(): void => {
          dispatch({ type: 'jumpNew', windowId });
        }}
      />
    </div>
  );
}
