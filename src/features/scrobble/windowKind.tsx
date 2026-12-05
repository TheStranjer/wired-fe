/**
 * The `scrobble` window kind (decisions 13 and 23): the form that posts what
 * one account is listening to. Its ref is
 * `{ kind: 'scrobble', accountKey, target: null }`, so there is one per
 * account, titled `scrobble · @me@host` (src/state/scrobbleWindow). Opened by
 * `/scrobble` and the start menu. Plain text typed here posts as the window's
 * account.
 */

import { ScrobbleWindow } from './ScrobbleWindow';
import { postAsWindowAccount } from '../../state/postAsWindowAccount';
import type { WindowKindDefinition } from '../../state/windowKind';

/** The self-registered definition src/app/windowKinds.ts collects. */
export const windowKind: WindowKindDefinition = {
  kind: 'scrobble',
  topic: (window) => window.title,
  Component: ScrobbleWindow,
  onPost: postAsWindowAccount,
};
