/**
 * One window's scrollback as its buffer holds it (AGENTS.md "Layout": src/views
 * is the rendering shared by every window): every line of the window's own
 * buffer, oldest first, each keyed by the stable key the buffer gave it so a
 * line that stays on screen keeps its DOM. An unknown window reads as the empty
 * buffer, so a window that has just closed renders nothing rather than throwing.
 * ./FreshScrollback asks for older history at the top and marks what is new; in
 * cards density, favourites, boosts and reactions on one post are drawn as one
 * group (decision 15); IRC lines show every notification. The pinned lines at
 * the end of a profile's buffer sit in their own titled footer.
 */
import { type JSX, useId } from 'react';

import styles from './BufferView.module.css';
import { FreshScrollback, type Row } from './FreshScrollback';
import { LineView } from './LineView';
import { NotificationGroupCard } from './NotificationGroupCard';
import { useT } from '../i18n/I18nProvider';
import type { LineData } from '../state/buffer';
import { isPinned } from '../state/bufferFooter';
import { groupNotifications } from '../state/notificationGroups';
import { bufferFor, displayFor } from '../state/selectors';
import { useAppState } from '../state/StateContext';

/** Props of {@link BufferView}: the window to show and the region's name. */
type BufferViewProps = {
  readonly windowId: string;
  /** Accessible name of the log region, e.g. "home timeline". */
  readonly label: string;
};

/** {@link lines} of window {@link windowId}, each a row drawn by its own view. */
function rowsOf(lines: readonly LineData[], windowId: string): Row[] {
  return lines.map((line) => ({
    at: line.key,
    element: <LineView key={line.key} line={line} windowId={windowId} />,
  }));
}

/** {@link lines} as cards: like {@link rowsOf}, with notification groups folded. */
function cardRowsOf(lines: readonly LineData[], windowId: string): Row[] {
  return groupNotifications(lines).map((item) =>
    item.kind === 'group'
      ? {
          at: item.newest.key,
          element: <NotificationGroupCard group={item} key={item.key} windowId={windowId} />,
        }
      : { at: item.key, element: <LineView key={item.key} line={item} windowId={windowId} /> },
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
      {rowsOf(lines, windowId).map((row) => row.element)}
    </section>
  );
}

/** The scrollback's rows: the paged lines, then the pinned footer if there is one. */
function allRowsOf(lines: readonly LineData[], windowId: string, cards: boolean): Row[] {
  const at = lines.findIndex(isPinned);
  const end = at < 0 ? lines.length : at;
  const paged = lines.slice(0, end);
  const rows = cards ? cardRowsOf(paged, windowId) : rowsOf(paged, windowId);
  const pinned = lines.slice(end);
  const [first] = pinned;
  if (first === undefined) {
    return rows;
  }
  const footer = <PinnedFooter key="pinned" lines={pinned} windowId={windowId} />;
  return [...rows, { at: first.key, element: footer }];
}

/** The scrollback of one window: its buffer's lines, oldest first. */
export function BufferView(props: BufferViewProps): JSX.Element {
  const { windowId, label } = props;
  const state = useAppState();
  const { lines } = bufferFor(state, windowId);
  const cards = displayFor(state, windowId).density === 'cards';
  return (
    <FreshScrollback label={label} rows={allRowsOf(lines, windowId, cards)} windowId={windowId} />
  );
}
