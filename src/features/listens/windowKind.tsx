/**
 * The `listens` window kind (decisions 13 and 23): an account's listening
 * history. Its ref is `{ kind: 'listens', accountKey: <the viewer>, target:
 * <the author's account id> }` (src/state/listensWindow), titled
 * `♪ @alice@host`. Opened by `/listens` and the button on a profile. Plain text
 * typed here posts as the window's account (src/state/postAsWindowAccount).
 */

import { ListensWindow } from './ListensWindow';
import { postAsWindowAccount } from '../../state/postAsWindowAccount';
import type { WindowKindDefinition } from '../../state/windowKind';

/** The self-registered definition src/app/windowKinds.ts collects. */
export const windowKind: WindowKindDefinition = {
  kind: 'listens',
  topic: (window) => window.title,
  Component: ListensWindow,
  onPost: postAsWindowAccount,
};
