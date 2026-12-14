/**
 * What only a `connected` window adds to a post (decision 28): the reason line,
 * drawn for a post that came with reasons, and the `/less` menu row. The
 * reasons are read from the line's own status, not a boosted original: the
 * server attaches them to the entity it served.
 */
import type { ReactNode } from 'react';

import { reasonText } from './connectedReasons';
import type { PostLineTarget } from './postLineProps';
import type { Translate } from '../i18n/messages';
import type { AppState } from '../state/appState';
import type { PostActionLines } from '../ui/postActionTypes';
import { ReasonLine } from '../ui/ReasonLine';

/** Whether the window under {@link windowId} shows the Connected timeline. */
function isConnected(state: AppState, windowId: string): boolean {
  return state.windows.windows.find((w) => w.id === windowId)?.ref.kind === 'connected';
}

/** The line saying why {@link target}'s post is in its window; undefined when there is none to draw. */
export function reasonLineFor(state: AppState, target: PostLineTarget, t: Translate): ReactNode {
  const { windowId, status } = target;
  const text = isConnected(state, windowId) ? reasonText(status.connected_reasons ?? [], t) : null;
  return text === null ? undefined : <ReasonLine text={text} />;
}

/** {@link lines} as a card in that window offers them: `less` only in a `connected` window. */
export function actionLinesFor(
  state: AppState,
  windowId: string,
  lines: PostActionLines,
): PostActionLines {
  return isConnected(state, windowId)
    ? lines
    : Object.fromEntries(Object.entries(lines).filter(([name]) => name !== 'less'));
}
