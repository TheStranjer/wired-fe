/**
 * The `requests` window kind: the pending follow requests of one account, a
 * row per asker with its picture, name, handle and Accept / Reject buttons.
 * An answered row stays, dimmed, with its outcome. Pages come through the
 * loader every paged window shares, so `/more` and the `more` button read on;
 * the lines printed into the window (an error) show under the list. Plain
 * text typed here posts as the window's account.
 */

import type { JSX } from 'react';

import styles from './RequestsWindow.module.css';
import { listFollowRequests } from '../../api/endpoints/followRequests';
import type { Account } from '../../api/schemas/account';
import { useT } from '../../i18n/I18nProvider';
import { t } from '../../i18n/translate';
import type { ClickModifiers } from '../../lib/clickModifiers';
import { escapeHtml } from '../../lib/escapeHtml';
import { followOutcome } from '../../state/followRequests';
import { clickOpen } from '../../state/placementFromClick';
import { postAsWindowAccount } from '../../state/postAsWindowAccount';
import { profileWindowOpen } from '../../state/profileWindow';
import { bufferFor, windowAccountKey } from '../../state/selectors';
import { useAppDispatch, useAppState } from '../../state/StateContext';
import type { WindowKindDefinition } from '../../state/windowKind';
import { Avatar } from '../../ui/Avatar';
import { ProfileButton } from '../../ui/ProfileButton';
import { RemoteHtml } from '../../ui/RemoteHtml';
import { FollowRequestButtons } from '../../views/FollowRequestButtons';
import { LineView } from '../../views/LineView';
import type { PageLoader } from '../../views/pagedFetch';
import { usePages } from '../../views/usePagedBuffer';

/** How many requests one page asks for. */
const PAGE_SIZE = 40;

/** One asker: who it is, and the answer to its request. */
function Row(props: {
  readonly account: Account;
  readonly accountKey: string | null;
}): JSX.Element {
  const { account, accountKey } = props;
  const state = useAppState();
  const dispatch = useAppDispatch();
  const answered = followOutcome(state, accountKey, account.id) !== null;
  const handle = `@${account.acct}`;
  const open = (click: ClickModifiers): void => {
    dispatch(clickOpen(state.settings, profileWindowOpen(account, accountKey), click));
  };
  const name = account.display_name === '' ? account.username : account.display_name;
  return (
    <li className={answered ? styles['answered'] : styles['row']}>
      <ProfileButton form="picture" handle={handle} onOpen={open}>
        <Avatar
          animate={false}
          handle={handle}
          size="medium"
          src={account.avatar}
          staticSrc={account.avatar_static}
        />
      </ProfileButton>
      <span className={styles['who']}>
        <ProfileButton form="name" handle={handle} name={name} onOpen={open}>
          <RemoteHtml emojis={account.emojis} html={escapeHtml(name)} inline />
        </ProfileButton>
        <span className={styles['handle']}>{handle}</span>
      </span>
      <FollowRequestButtons
        accountId={account.id}
        accountKey={accountKey}
        acct={account.acct}
        target={`@${account.acct}`}
      />
    </li>
  );
}

/** The loader of one window's pages, delivering into its list. */
function loaderFor(accountKey: string | null): PageLoader<Account> {
  return {
    fetchPage: async (session, page, signal) => await listFollowRequests(session, page, signal),
    deliver: (accounts, _where, windowId) => ({
      type: 'followRequestsPage',
      windowId,
      accountKey,
      accounts,
    }),
    pageSize: PAGE_SIZE,
  };
}

/** The requests window: the askers, the way to read on, and what was printed. */
function RequestsWindow({ windowId }: { readonly windowId: string }): JSX.Element {
  const state = useAppState();
  const dispatch = useAppDispatch();
  const tr = useT();
  const accountKey = windowAccountKey(state, windowId);
  usePages(windowId, loaderFor(accountKey));
  const { accounts = [], lines, load, exhausted } = bufferFor(state, windowId);
  const loaded = load === 'loaded';
  return (
    <div className={styles['window']}>
      {loaded && accounts.length === 0 ? (
        <p className={styles['notice']}>{tr('features.requests.empty')}</p>
      ) : undefined}
      <ul aria-label={tr('features.requests.list_label')} className={styles['list']}>
        {accounts.map((account) => (
          <Row account={account} accountKey={accountKey} key={account.id} />
        ))}
      </ul>
      {loaded && !exhausted ? (
        <button
          className={styles['more']}
          onClick={() => {
            dispatch({ type: 'requestOlder', windowId });
          }}
          type="button"
        >
          {tr('features.requests.more')}
        </button>
      ) : undefined}
      {lines.map((line) => (
        <LineView key={line.key} line={line} windowId={windowId} />
      ))}
    </div>
  );
}

/** The self-registered definition src/app/windowKinds.ts collects. */
export const windowKind: WindowKindDefinition = {
  kind: 'requests',
  topic: () => t('features.requests.topic'),
  Component: RequestsWindow,
  onPost: postAsWindowAccount,
};
