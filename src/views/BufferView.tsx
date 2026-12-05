/**
 * One window's scrollback as its buffer holds it (AGENTS.md "Layout": src/views
 * is the rendering shared by every window): every line of the window's own
 * buffer, oldest first, each keyed by the stable key the buffer gave it so a
 * line that stays on screen keeps its DOM. An unknown window reads as the empty
 * buffer, so a window that has just closed renders nothing rather than throwing.
 * ./FreshScrollback asks for older history at the top and marks what is new; in
 * cards density, favourites, boosts and reactions on one post are drawn as one
 * group (decision 15); IRC lines show every notification. The pinned lines at
 * the end of a profile's buffer sit in their own titled footer. A window keeping
 * a reading place passes `tracking`, and each line or group above that footer is
 * then marked with an entry id (or what `markOf` answers instead), a group with
 * its newest member's (decision 22).
 */
import { type JSX, useId } from 'react';

import styles from './BufferView.module.css';
import { FreshScrollback, type Row } from './FreshScrollback';
import { LineView } from './LineView';
import { NotificationGroupCard } from './NotificationGroupCard';
import { useT } from '../i18n/I18nProvider';
import type { LineData } from '../state/buffer';
import { isPinned } from '../state/bufferFooter';
import { groupNotifications, type NotificationGroup } from '../state/notificationGroups';
import { entryIdOf } from '../state/readingPlace';
import { bufferFor, displayFor } from '../state/selectors';
import { useAppState } from '../state/StateContext';
import type { ScrollTracking } from '../ui/useScrollTracking';

/** Props of {@link BufferView}: the window to show and the region's name. */
type BufferViewProps = {
  readonly windowId: string;
  /** Accessible name of the log region, e.g. "home timeline". */
  readonly label: string;
  /** The window's reading place link; absent for windows that keep none. */
  readonly tracking?: ScrollTracking | undefined;
  /** What marks a tracked line; its entry id unless the window says otherwise. */
  readonly markOf?: ((line: LineData) => string | null) | undefined;
};

/** How a window's lines are drawn. */
type Drawing = {
  readonly windowId: string;
  /** Whether notification groups fold into one card. */
  readonly cards: boolean;
  /** What marks each line or group; null where no place is kept. */
  readonly markOf: ((line: LineData) => string | null) | null;
};

/** One line, or one group of notifications, as it is drawn. */
function drawn(item: LineData | NotificationGroup, windowId: string): JSX.Element {
  return item.kind === 'group' ? (
    <NotificationGroupCard group={item} key={item.key} windowId={windowId} />
  ) : (
    <LineView key={item.key} line={item} windowId={windowId} />
  );
}

/** One line or group as a row, marked when the window keeps a place. */
function rowOf(item: LineData | NotificationGroup, drawing: Drawing): Row {
  const { windowId, markOf } = drawing;
  const newest = item.kind === 'group' ? item.newest : item;
  const view = drawn(item, windowId);
  return {
    at: newest.key,
    element:
      markOf === null ? (
        view
      ) : (
        <div data-entry-id={markOf(newest)} key={item.key}>
          {view}
        </div>
      ),
  };
}

/** {@link lines} as rows, one by one, or group by group in cards density. */
function rowsOf(lines: readonly LineData[], drawing: Drawing): Row[] {
  const items = drawing.cards ? groupNotifications(lines) : lines;
  return items.map((item) => rowOf(item, drawing));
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

/** The scrollback's rows: the paged lines, then the pinned footer if there is one. */
function allRowsOf(lines: readonly LineData[], drawing: Drawing): Row[] {
  const at = lines.findIndex(isPinned);
  const end = at < 0 ? lines.length : at;
  const rows = rowsOf(lines.slice(0, end), drawing);
  const pinned = lines.slice(end);
  const [first] = pinned;
  if (first === undefined) {
    return rows;
  }
  const footer = <PinnedFooter key="pinned" lines={pinned} windowId={drawing.windowId} />;
  return [...rows, { at: first.key, element: footer }];
}

/** The scrollback of one window: its buffer's lines, oldest first. */
export function BufferView(props: BufferViewProps): JSX.Element {
  const { windowId, label, tracking, markOf = entryIdOf } = props;
  const state = useAppState();
  const { lines } = bufferFor(state, windowId);
  const cards = displayFor(state, windowId).density === 'cards';
  return (
    <FreshScrollback
      label={label}
      rows={allRowsOf(lines, { windowId, cards, markOf: tracking === undefined ? null : markOf })}
      tracking={tracking}
      windowId={windowId}
    />
  );
}
