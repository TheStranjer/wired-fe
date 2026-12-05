/**
 * The rows of one follows window (decision 13, WFE-460): its accounts, drawn by
 * the shared account rows (src/views/accountRows), then what it says in place
 * of them: a hidden list or an empty one.
 */

import type { JSX } from 'react';

import styles from './FollowsWindow.module.css';
import { useT } from '../../i18n/I18nProvider';
import type { Translate } from '../../i18n/messages';
import type { FollowList } from '../../lib/followList';
import type { Buffer } from '../../state/buffer';
import { bufferFor } from '../../state/selectors';
import { useAppState } from '../../state/StateContext';
import { useAccountRows } from '../../views/accountRows';

/** What the window says in place of rows: a hidden list, an empty one, or nothing. */
function noticeOf(buffer: Buffer, which: FollowList, t: Translate): string | null {
  const { follows, load } = buffer;
  const hidden = follows?.hiddenHandle ?? null;
  if (hidden !== null) {
    return t('features.follows.hidden', { handle: hidden });
  }
  const empty = load === 'loaded' && follows?.accounts.length === 0;
  return empty ? t(`features.follows.no_${which}`) : null;
}

/** The rows of follows window {@link windowId}, showing {@link which} list. */
export function useFollowRows(windowId: string, which: FollowList): readonly JSX.Element[] {
  const t = useT();
  const buffer = bufferFor(useAppState(), windowId);
  const rows = useAccountRows(windowId, buffer.follows?.accounts ?? []);
  const notice = noticeOf(buffer, which, t);
  return notice === null
    ? rows
    : [
        ...rows,
        <p className={styles['notice']} key="notice">
          {notice}
        </p>,
      ];
}
