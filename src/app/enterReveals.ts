/**
 * Enter on a collapsed filtered post (decision 15): in navigation mode, with
 * the selection on one, Enter opens it with `/show` instead of returning to
 * insert mode. Every other Enter keeps its meaning (src/keys/mode).
 */

import type { KeyDecision } from '../keys/decide';
import type { AppState } from '../state/appState';
import { selectedStatus } from '../state/bufferSelection';
import { isCollapsed, lineVerdict } from '../state/filterContext';
import { activeBuffer } from '../state/selectors';
import { activeWindow } from '../windows/model';

/** Whether the active window's selection stands on a collapsed post. */
function onCollapsed(state: AppState): boolean {
  const buffer = activeBuffer(state);
  const status = selectedStatus(buffer);
  if (status === null || buffer.selectedKey === null) {
    return false;
  }
  const { id } = activeWindow(state.windows);
  const verdict = lineVerdict(state, id, { lineKey: buffer.selectedKey, status });
  return isCollapsed(state, verdict, status);
}

/** The decision that opens the selected post for this chord, or null for any other press. */
export function revealDecision(
  state: AppState,
  pending: string | null,
  chord: string,
): KeyDecision | null {
  const reveals =
    chord === 'Enter' && pending === null && state.mode === 'navigation' && onCollapsed(state);
  return reveals ? { kind: 'run', line: '/show' } : null;
}
