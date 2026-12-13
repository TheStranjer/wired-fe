/**
 * The `↻` button of a pane's title bar (decisions 6 and 21): it focuses its
 * pane and runs `/refresh`. Only windows that can catch up have it.
 */
import type { JSX } from 'react';

import styles from './PaneActions.module.css';
import { useCommandTip } from './useCommandTip';
import { useRunOnPane } from './useRunOnPane';
import { useT } from '../i18n/I18nProvider';
import type { WindowKind, WindowState } from '../windows/model';

/** The window kinds whose loader answers a catch-up. */
const CATCH_UP_KINDS: ReadonlySet<WindowKind> = new Set<WindowKind>([
  'connected',
  'trending',
  'dm',
  'federated',
  'feed',
  'hashtag',
  'home',
  'list',
  'listens',
  'local',
  'notifications',
  'profile',
  'thread',
]);

/** The `↻` button of the pane `paneId`, which shows the window `win`; none for other kinds. */
export function RefreshButton(props: {
  readonly paneId: string;
  readonly win: WindowState;
}): JSX.Element | null {
  const { paneId, win } = props;
  const runOnPane = useRunOnPane(paneId);
  const tip = useCommandTip();
  const t = useT();
  if (!CATCH_UP_KINDS.has(win.ref.kind)) {
    return null;
  }
  return (
    <button
      type="button"
      className={styles['button']}
      aria-label={t('app.refresh_window', { title: win.title })}
      title={tip(t('app.tip_refresh'), 'refresh')}
      onClick={() => {
        runOnPane({ line: '/refresh', prefill: false });
      }}
    >
      ↻
    </button>
  );
}
