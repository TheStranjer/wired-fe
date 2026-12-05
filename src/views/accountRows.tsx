/**
 * A list of accounts as rows, shared by the follows and engagement windows
 * (WFE-460, WFE-458): each row is the picture when the window shows avatars,
 * the display name through the sanitising renderer and the handle, the whole
 * row a button that opens the profile, placed as the click says.
 */

import type { JSX } from 'react';

import styles from './AccountRows.module.css';
import { fullHandle } from '../accounts/handle';
import type { Account } from '../api/schemas/account';
import type { ClickModifiers } from '../lib/clickModifiers';
import { escapeHtml } from '../lib/escapeHtml';
import { clickOpen } from '../state/placementFromClick';
import { profileWindowOpen } from '../state/profileWindow';
import { displayFor, sessionFor, windowAccountKey } from '../state/selectors';
import { useAppDispatch, useAppState } from '../state/StateContext';
import { Avatar } from '../ui/Avatar';
import { onMiddleClick } from '../ui/middleClick';
import { RemoteHtml } from '../ui/RemoteHtml';

/** Props of {@link AccountRow}. */
type AccountRowProps = {
  readonly account: Account;
  /** The full handle, without its leading `@`. */
  readonly handle: string;
  readonly avatars: boolean;
  readonly onOpen: (click: ClickModifiers) => void;
};

/** The account as a row that opens its profile. */
function AccountRow(props: AccountRowProps): JSX.Element {
  const { account, handle, avatars, onOpen } = props;
  const name = account.display_name === '' ? account.username : account.display_name;
  const emojis = account.emojis.map(({ shortcode, static_url }) => ({
    shortcode,
    url: static_url,
  }));
  return (
    <div>
      <button
        className={styles['row']}
        onAuxClick={onMiddleClick(onOpen)}
        onClick={onOpen}
        type="button"
      >
        {avatars ? (
          <Avatar
            animate={false}
            handle={`@${handle}`}
            size="small"
            src={account.avatar}
            staticSrc={account.avatar_static}
          />
        ) : undefined}
        <span>
          <RemoteHtml emojis={emojis} html={escapeHtml(name)} inline />
        </span>
        <span className={styles['handle']}>{`@${handle}`}</span>
      </button>
    </div>
  );
}

/** The rows of {@link accounts} in window {@link windowId}, each opening its profile. */
export function useAccountRows(
  windowId: string,
  accounts: readonly Account[],
): readonly JSX.Element[] {
  const state = useAppState();
  const dispatch = useAppDispatch();
  const key = windowAccountKey(state, windowId);
  const origin = sessionFor(state, key)?.origin ?? '';
  const { avatars } = displayFor(state, windowId);
  return accounts.map((account) => (
    <AccountRow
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
