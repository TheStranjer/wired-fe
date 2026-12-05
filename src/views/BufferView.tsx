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
 * the end of a profile's buffer sit in their own titled footer. A window keeping
 * a reading place passes `tracking`, and each line or group above that footer is
 * then marked with an entry id, a group with its newest member's (decision 22).
 */
import { type JSX, useId } from 'react';

import styles from './BufferView.module.css';
import { LineView } from './LineView';
import { NotificationGroupCard } from './NotificationGroupCard';
import { useT } from '../i18n/I18nProvider';
import type { LineData } from '../state/buffer';
import { isPinned } from '../state/bufferFooter';
import { groupNotifications, type NotificationGroup } from '../state/notificationGroups';
import { entryIdOf } from '../state/readingPlace';
import { bufferFor, displayFor } from '../state/selectors';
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

/** How a window's lines are drawn. */
type Drawing = {
  readonly windowId: string;
  /** Whether notification groups fold into one card. */
  readonly cards: boolean;
  /** Whether each line or group carries its entry id. */
  readonly marked: boolean;
};

/** One line, or one group of notifications, as it is drawn. */
function drawn(item: LineData | NotificationGroup, windowId: string): JSX.Element {
  return item.kind === 'group' ? (
    <NotificationGroupCard group={item} key={item.key} windowId={windowId} />
  ) : (
    <LineView key={item.key} line={item} windowId={windowId} />
  );
}

/** {@link lines} drawn one by one, or group by group, marked when the window keeps a place. */
function viewsOf(lines: readonly LineData[], drawing: Drawing): JSX.Element[] {
  const { windowId, cards, marked } = drawing;
  return (cards ? groupNotifications(lines) : lines).map((item) =>
    marked ? (
      <div data-entry-id={entryIdOf(item.kind === 'group' ? item.newest : item)} key={item.key}>
        {drawn(item, windowId)}
      </div>
    ) : (
      drawn(item, windowId)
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
      {lines.map((line) => drawn(line, windowId))}
    </section>
  );
}

/** The scrollback's children: the paged lines, then the pinned footer if there is one. */
function childrenOf(lines: readonly LineData[], drawing: Drawing): JSX.Element[] {
  const at = lines.findIndex(isPinned);
  if (at < 0) {
    return viewsOf(lines, drawing);
  }
  const footer = <PinnedFooter key="pinned" lines={lines.slice(at)} windowId={drawing.windowId} />;
  return [...viewsOf(lines.slice(0, at), drawing), footer];
}

/** The scrollback of one window: its buffer's lines, oldest first. */
export function BufferView(props: BufferViewProps): JSX.Element {
  const { windowId, label, tracking } = props;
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
      tracking={tracking}
    >
      {childrenOf(lines, { windowId, cards, marked: tracking !== undefined })}
    </Scrollback>
  );
}
