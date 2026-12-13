/**
 * The reason line of one post line (decision 28): drawn in a `connected` window
 * for a post that came with reasons, and nowhere else. The reasons are read
 * from the line's own status, not a boosted original: the server attaches them
 * to the entity it served.
 */
import type { ReactNode } from 'react';

import { reasonText } from './connectedReasons';
import type { PostLineTarget } from './postLineProps';
import type { Translate } from '../i18n/messages';
import type { AppState } from '../state/appState';
import { ReasonLine } from '../ui/ReasonLine';

/** The line saying why {@link target}'s post is in its window; undefined when there is none to draw. */
export function reasonLineFor(state: AppState, target: PostLineTarget, t: Translate): ReactNode {
  const { windowId, status } = target;
  const kind = state.windows.windows.find((w) => w.id === windowId)?.ref.kind;
  const text = kind === 'connected' ? reasonText(status.connected_reasons ?? [], t) : null;
  return text === null ? undefined : <ReasonLine text={text} />;
}
