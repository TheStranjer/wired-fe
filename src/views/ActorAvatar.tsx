/**
 * A notification actor's small picture (WFE-481): a button to their profile
 * when the notification's sentence names them, a plain picture when it does not.
 */
import type { JSX } from 'react';

import type { Account } from '../api/schemas/account';
import type { ClickModifiers } from '../lib/clickModifiers';
import { Avatar } from '../ui/Avatar';
import { ProfileButton } from '../ui/ProfileButton';

/** The actor's small picture, a button to their profile when the sentence names them. */
export function ActorAvatar(props: {
  readonly account: Account;
  readonly handle: string;
  readonly open: ((click: ClickModifiers) => void) | undefined;
}): JSX.Element {
  const { account, handle, open } = props;
  const picture = (
    <Avatar
      animate={false}
      handle={`@${handle}`}
      size="small"
      src={account.avatar}
      staticSrc={account.avatar_static}
    />
  );
  return open === undefined ? (
    picture
  ) : (
    <ProfileButton form="picture" handle={`@${handle}`} onOpen={open}>
      {picture}
    </ProfileButton>
  );
}
