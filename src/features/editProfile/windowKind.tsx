/**
 * The `editProfile` window kind (decision 13): a signed-in account's own
 * profile as a form. Its ref is
 * `{ kind: 'editProfile', accountKey, target: null }`, so there is one per
 * account, titled `edit profile · @me@host` (src/state/editProfileWindow).
 * Opened by `/profile edit`, the whois block's Edit profile button and the
 * start menu. Plain text typed here posts as the window's account.
 */

import { EditProfileWindow } from './EditProfileWindow';
import { postAsWindowAccount } from '../../state/postAsWindowAccount';
import type { WindowKindDefinition } from '../../state/windowKind';

/** The self-registered definition src/app/windowKinds.ts collects. */
export const windowKind: WindowKindDefinition = {
  kind: 'editProfile',
  topic: (window) => window.title,
  Component: EditProfileWindow,
  onPost: postAsWindowAccount,
};
