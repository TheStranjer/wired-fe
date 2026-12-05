/**
 * The follows window (decision 13, WFE-460): the accounts of one list, oldest
 * at the top, above the window's client messages, in the same scrollback every
 * window has, so reaching the top asks for the older page. A row opens that
 * account's profile, placed as the click says. A hidden or empty list says so.
 */

import type { JSX } from 'react';

import { FollowRow } from './FollowRow';
import styles from './FollowsWindow.module.css';
import { useFollows } from './useFollows';
import { fullHandle } from '../../accounts/handle';
import type { Account } from '../../api/schemas/account';
import { useT } from '../../i18n/I18nProvider';
import type { Translate } from '../../i18n/messages';
import type { FollowList } from '../../lib/followList';
import type { Buffer } from '../../state/buffer';
import { clickOpen } from '../../state/placementFromClick';
import { profileWindowOpen } from '../../state/profileWindow';
import { bufferFor, displayFor, sessionFor, windowAccountKey } from '../../state/selectors';
import { useAppDispatch, useAppState } from '../../state/StateContext';
import { Scrollback } from '../../ui/Scrollback';
import { LineView } from '../../views/LineView';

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

/** The rows of {@link accounts}, each opening its profile. */
function useRows(windowId: string, accounts: readonly Account[]): readonly JSX.Element[] {
  const state = useAppState();
  const dispatch = useAppDispatch();
  const key = windowAccountKey(state, windowId);
  const origin = sessionFor(state, key)?.origin ?? '';
  const { avatars } = displayFor(state, windowId);
  return accounts.map((account) => (
    <FollowRow
      account={account}
      avatars={avatars}
      handle={fullHandle(account, origin)}
      key={`account:${account.id}`}
      onOpen={(click) => {
        dispatch(clickOpen(state.settings, profileWindowOpen(account, key), click));
      }}
    />
  ));
}

/** The follows window {@link props.windowId}. */
export function FollowsWindow(props: { readonly windowId: string }): JSX.Element {
  const { windowId } = props;
  const state = useAppState();
  const dispatch = useAppDispatch();
  const t = useT();
  const win = state.windows.windows.find((candidate) => candidate.id === windowId);
  const which = win?.ref.which ?? 'followers';
  useFollows(windowId, win?.ref.target ?? '', which);
  const buffer = bufferFor(state, windowId);
  const rows = useRows(windowId, buffer.follows?.accounts ?? []);
  const notice = noticeOf(buffer, which, t);
  return (
    <Scrollback
      label={win?.title ?? t('features.follows.log_label')}
      onReachTop={() => {
        dispatch({ type: 'requestOlder', windowId });
      }}
    >
      {[
        ...rows,
        ...(notice === null
          ? []
          : [
              <p className={styles['notice']} key="notice">
                {notice}
              </p>,
            ]),
        ...buffer.lines.map((line) => <LineView key={line.key} line={line} windowId={windowId} />),
      ]}
    </Scrollback>
  );
}
