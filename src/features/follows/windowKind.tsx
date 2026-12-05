/**
 * The `follows` window kind (decision 13, WFE-460): who follows an account, or
 * whom it follows. Its ref is `{ kind: 'follows', accountKey: <the reading
 * account>, target: <account id>, which: 'followers' | 'following' }`
 * (src/state/followsWindow), titled `followers · @alice@host`. Opened by
 * `/followers`, `/following` and the counts on a profile. Plain text typed
 * here posts as the window's account (src/state/postAsWindowAccount).
 */

import { FollowsWindow } from './FollowsWindow';
import { postAsWindowAccount } from '../../state/postAsWindowAccount';
import type { WindowKindDefinition } from '../../state/windowKind';

/** The self-registered definition src/app/windowKinds.ts collects. */
export const windowKind: WindowKindDefinition = {
  kind: 'follows',
  topic: (window) => window.title,
  Component: FollowsWindow,
  onPost: postAsWindowAccount,
};
