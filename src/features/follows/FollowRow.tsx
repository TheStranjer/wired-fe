/**
 * One account of a follow list (decision 13, WFE-460): its picture when the
 * window shows avatars, its display name through the sanitising renderer and
 * its handle, the whole row a button that opens the profile. Purely
 * presentational: what the click does is the window's business.
 */

import type { JSX } from 'react';

import styles from './FollowsWindow.module.css';
import type { Account } from '../../api/schemas/account';
import type { ClickModifiers } from '../../lib/clickModifiers';
import { escapeHtml } from '../../lib/escapeHtml';
import { Avatar } from '../../ui/Avatar';
import { onMiddleClick } from '../../ui/middleClick';
import { RemoteHtml } from '../../ui/RemoteHtml';

/** Props of {@link FollowRow}. */
type FollowRowProps = {
  readonly account: Account;
  /** The full handle, without its leading `@`. */
  readonly handle: string;
  readonly avatars: boolean;
  readonly onOpen: (click: ClickModifiers) => void;
};

/** The account as a row that opens its profile. */
export function FollowRow(props: FollowRowProps): JSX.Element {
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
