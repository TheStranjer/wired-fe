/**
 * "Show less like this" (decision 28): once the server has taken `/less`, the
 * post comes off every `connected` window, whichever account's it is. Other
 * windows keep it, since only the Connected ranking was told.
 */
import type { AppState } from './appState';
import { removeStatus } from './bufferPosts';

/** The server took "show less like this" for one post. */
export type ShowLessAction = { readonly type: 'showLess'; readonly statusId: string };

/** {@link state} with the post taken off the buffer of every `connected` window. */
export function showLessReducer(state: AppState, action: ShowLessAction): AppState {
  const buffers = new Map(state.buffers);
  let changed = false;
  for (const { id, ref } of state.windows.windows) {
    const buffer = ref.kind === 'connected' ? buffers.get(id) : undefined;
    if (buffer !== undefined) {
      const next = removeStatus(buffer, action.statusId);
      buffers.set(id, next);
      changed ||= next !== buffer;
    }
  }
  return changed ? { ...state, buffers } : state;
}
