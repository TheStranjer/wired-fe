/**
 * One window's scrollback as its buffer holds it (AGENTS.md "Layout": src/views
 * is the rendering shared by every window): every line of the window's own
 * buffer, oldest first, each keyed by the stable key the buffer gave it so a
 * line that stays on screen keeps its DOM. An unknown window reads as the empty
 * buffer, so a window that has just closed renders nothing rather than throwing.
 * Scrolling to the very top asks the reducer for that window's older history;
 * whichever loader owns the window answers the ask (see ./useTimeline). In
 * cards density, favourites, boosts and reactions on one post are drawn as one
 * group (decision 15); IRC lines show every notification.
 */
import type { JSX } from 'react';

import { LineView } from './LineView';
import { NotificationGroupCard } from './NotificationGroupCard';
import { groupNotifications } from '../state/notificationGroups';
import { bufferFor, displayFor } from '../state/selectors';
import { useAppDispatch, useAppState } from '../state/StateContext';
import { Scrollback } from '../ui/Scrollback';

/** Props of {@link BufferView}: the window to show and the region's name. */
type BufferViewProps = {
  readonly windowId: string;
  /** Accessible name of the log region, e.g. "home timeline". */
  readonly label: string;
};

/** The scrollback of one window: its buffer's lines, oldest first. */
export function BufferView(props: BufferViewProps): JSX.Element {
  const { windowId, label } = props;
  const dispatch = useAppDispatch();
  const state = useAppState();
  const { lines } = bufferFor(state, windowId);
  const cards = displayFor(state, windowId).density === 'cards';
  return (
    <Scrollback
      label={label}
      onReachTop={(): void => {
        dispatch({ type: 'requestOlder', windowId });
      }}
    >
      {(cards ? groupNotifications(lines) : lines).map((item) =>
        item.kind === 'group' ? (
          <NotificationGroupCard group={item} key={item.key} windowId={windowId} />
        ) : (
          <LineView key={item.key} line={item} windowId={windowId} />
        ),
      )}
    </Scrollback>
  );
}
