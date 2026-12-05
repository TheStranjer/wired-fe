/**
 * The `listens` window kind (decisions 13 and 23): an account's listening
 * history. Its ref is `{ kind: 'listens', accountKey: <the viewer>, target:
 * <the author's account id> }` (src/state/listensWindow), titled
 * `♪ @alice@host`. Opened by `/listens` and the button on a profile. Plain text
 * typed here posts as the window's account (src/state/postAsWindowAccount).
 */

import { ListensWindow } from './ListensWindow';
import { useListensCatchUp } from './useListens';
import { postAsWindowAccount } from '../../state/postAsWindowAccount';
import { useAppState } from '../../state/StateContext';
import type { WindowKindDefinition } from '../../state/windowKind';

/** The listens window's catch-up while no pane draws it. */
function ListensCatchUp({ windowId }: { readonly windowId: string }): null {
  const win = useAppState().windows.windows.find((candidate) => candidate.id === windowId);
  useListensCatchUp(windowId, win?.ref.target ?? '');
  return null;
}

/** The self-registered definition src/app/windowKinds.ts collects. */
export const windowKind: WindowKindDefinition = {
  kind: 'listens',
  topic: (window) => window.title,
  Component: ListensWindow,
  CatchUp: ListensCatchUp,
  onPost: postAsWindowAccount,
};
