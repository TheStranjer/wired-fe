/**
 * Labels for lines the buffer does not hold (WFE-385): a Matrix room window
 * draws its lines from the room's timeline, not from its buffer, so it asks
 * the buffer's label book to name them by event id, in the order it first
 * sees them. The same book answers `/reply a3`, `/edit a3` and `/delete a3`.
 */
import { putBuffer } from './appReducer';
import type { AppState } from './appState';
import type { Buffer } from './buffer';
import { assignLabel } from '../windows/labels';

/** The ids of a room window's sent messages, to be given labels in order. */
export type MatrixLabelsAction = {
  readonly type: 'matrixLabels';
  readonly windowId: string;
  readonly ids: readonly string[];
};

/**
 * {@link buffer} with every id of {@link ids} labelled; the very same buffer
 * when each one already had a label.
 */
export function labelIds(buffer: Buffer, ids: readonly string[]): Buffer {
  const labels = ids.reduce((book, id) => assignLabel(book, id)[0], buffer.labels);
  return labels === buffer.labels ? buffer : { ...buffer, labels };
}

/** {@link state} with the ids of {@link action} labelled in its window's buffer; the same state when nothing changes. */
export function applyLabels(state: AppState, action: MatrixLabelsAction): AppState {
  const buffer = state.buffers.get(action.windowId);
  if (buffer === undefined) {
    return state;
  }
  const next = labelIds(buffer, action.ids);
  return next === buffer
    ? state
    : { ...state, buffers: putBuffer(state.buffers, action.windowId, next) };
}
