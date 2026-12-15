/**
 * The `admin` window kind (decisions 13 and 29): Connected's settings on the
 * server of one account, a form and not a timeline. Its ref is
 * `{ kind: 'admin', accountKey, target: null }`, so there is one per account.
 * Opened by `/admin` and the pane menu. Plain text typed here posts as the
 * window's account.
 */

import { AdminWindow } from './AdminWindow';
import { postAsWindowAccount } from '../../state/postAsWindowAccount';
import type { WindowKindDefinition } from '../../state/windowKind';

/** The self-registered definition src/app/windowKinds.ts collects. */
export const windowKind: WindowKindDefinition = {
  kind: 'admin',
  topic: (window) => window.title,
  Component: AdminWindow,
  onPost: postAsWindowAccount,
};
