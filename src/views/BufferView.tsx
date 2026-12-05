/**
 * One window's scrollback as its buffer holds it (AGENTS.md "Layout": src/views
 * is the rendering shared by every window): every line of the window's own
 * buffer, oldest first, each keyed by the stable key the buffer gave it so a
 * line that stays on screen keeps its DOM. An unknown window reads as the empty
 * buffer, so a window that has just closed renders nothing rather than throwing.
 * Scrolling to the very top asks the reducer for that window's older history;
 * whichever loader owns the window answers the ask (see ./useTimeline). In
 * cards density, favourites, boosts and reactions on one post are drawn as one
 * group (decision 15); IRC lines show every notification. The pinned lines at
 * the end of a profile's buffer sit in their own titled footer.
 */
import { type JSX, useId } from 'react';

import styles from './BufferView.module.css';
import { LineView } from './LineView';
import { NotificationGroupCard } from './NotificationGroupCard';
import { useT } from '../i18n/I18nProvider';
import type { LineData } from '../state/buffer';
import { isPinned } from '../state/bufferFooter';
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

/** {@link lines} of window {@link windowId}, each drawn by its own view. */
function viewsOf(lines: readonly LineData[], windowId: string): JSX.Element[] {
  return lines.map((line) => <LineView key={line.key} line={line} windowId={windowId} />);
}

/** {@link lines} as cards: like {@link viewsOf}, with notification groups folded. */
function cardViewsOf(lines: readonly LineData[], windowId: string): JSX.Element[] {
  return groupNotifications(lines).map((item) =>
    item.kind === 'group' ? (
      <NotificationGroupCard group={item} key={item.key} windowId={windowId} />
    ) : (
      <LineView key={item.key} line={item} windowId={windowId} />
    ),
  );
}

/** The pinned lines under their title. */
function PinnedFooter(props: {
  readonly lines: readonly LineData[];
  readonly windowId: string;
}): JSX.Element {
  const { lines, windowId } = props;
  const headingId = useId();
  const t = useT();
  return (
    <section aria-labelledby={headingId} className={styles['pinned']}>
      <h3 className={styles['heading']} id={headingId}>
        {t('views.pinned.heading')}
      </h3>
      {viewsOf(lines, windowId)}
    </section>
  );
}

/** The scrollback's children: the paged lines, then the pinned footer if there is one. */
function childrenOf(lines: readonly LineData[], windowId: string, cards: boolean): JSX.Element[] {
  const at = lines.findIndex(isPinned);
  const paged = at < 0 ? lines : lines.slice(0, at);
  const views = cards ? cardViewsOf(paged, windowId) : viewsOf(paged, windowId);
  if (at < 0) {
    return views;
  }
  const footer = <PinnedFooter key="pinned" lines={lines.slice(at)} windowId={windowId} />;
  return [...views, footer];
}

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
      {childrenOf(lines, windowId, cards)}
    </Scrollback>
  );
}
