/**
 * One window's scrollback as its buffer holds it (AGENTS.md "Layout": src/views
 * is the rendering shared by every window): every line of the window's own
 * buffer, oldest first, each keyed by the stable key the buffer gave it so a
 * line that stays on screen keeps its DOM. An unknown window reads as the empty
 * buffer, so a window that has just closed renders nothing rather than throwing.
 * Scrolling to the very top asks the reducer for that window's older history;
 * whichever loader owns the window answers the ask (see ./useTimeline). A
 * window keeping a reading place passes `tracking`, and each line is then
 * marked with its entry id (decision 22).
 */
import type { JSX } from 'react';

import { LineView } from './LineView';
import { entryIdOf } from '../state/readingPlace';
import { bufferFor } from '../state/selectors';
import { useAppDispatch, useAppState } from '../state/StateContext';
import { Scrollback } from '../ui/Scrollback';
import type { ScrollTracking } from '../ui/useScrollTracking';

/** Props of {@link BufferView}: the window to show and the region's name. */
type BufferViewProps = {
  readonly windowId: string;
  /** Accessible name of the log region, e.g. "home timeline". */
  readonly label: string;
  /** The window's reading place link; absent for windows that keep none. */
  readonly tracking?: ScrollTracking | undefined;
};

/** The scrollback of one window: its buffer's lines, oldest first. */
export function BufferView(props: BufferViewProps): JSX.Element {
  const { windowId, label, tracking } = props;
  const dispatch = useAppDispatch();
  const { lines } = bufferFor(useAppState(), windowId);
  return (
    <Scrollback
      label={label}
      onReachTop={(): void => {
        dispatch({ type: 'requestOlder', windowId });
      }}
      tracking={tracking}
    >
      {lines.map((line) =>
        tracking === undefined ? (
          <LineView key={line.key} line={line} windowId={windowId} />
        ) : (
          <div data-entry-id={entryIdOf(line)} key={line.key}>
            <LineView line={line} windowId={windowId} />
          </div>
        ),
      )}
    </Scrollback>
  );
}
