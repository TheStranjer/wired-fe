/**
 * What reaches a scheduled window's buffer (decision 25): the list its loader
 * fetched, a post newly scheduled or moved, and one cancelled. The list is
 * kept soonest first, the order the window numbers it in. Changes name the
 * account, not the window, since commands and the composer make them; without
 * an open and loaded window for that account they change nothing. The buffer
 * reducers of the other list windows are reached through
 * {@link applyListAction} too.
 */

import { putBuffer } from './appReducer';
import type { AppState } from './appState';
import { type FollowAction, applyFollowAction } from './followActions';
import type { ScheduledStatus } from '../api/schemas/scheduledStatus';
import { windowId } from '../windows/model';

/** One change to an account's scheduled posts. */
type ScheduledChange =
  | { readonly kind: 'load'; readonly items: readonly ScheduledStatus[] }
  | { readonly kind: 'put'; readonly item: ScheduledStatus }
  | { readonly kind: 'drop'; readonly id: string };

/** A change to the scheduled posts of one account. */
export type ScheduledAction = {
  readonly type: 'scheduled';
  readonly accountKey: string;
  readonly change: ScheduledChange;
};

/** {@link items} soonest first. */
export function soonestFirst(items: readonly ScheduledStatus[]): readonly ScheduledStatus[] {
  return items.toSorted((a, b) => Date.parse(a.scheduled_at) - Date.parse(b.scheduled_at));
}

/** The list the scheduled window of {@link accountKey} shows; undefined without one loaded. */
export function shownScheduled(
  state: AppState,
  accountKey: string,
): readonly ScheduledStatus[] | undefined {
  return state.buffers.get(windowId({ kind: 'scheduled', accountKey, target: null }))?.scheduled;
}

/** {@link list} after {@link change}; a list not yet loaded takes only a load. */
function changed(
  list: readonly ScheduledStatus[] | undefined,
  change: ScheduledChange,
): readonly ScheduledStatus[] | undefined {
  if (change.kind === 'load') {
    return soonestFirst(change.items);
  }
  if (list === undefined) {
    return undefined;
  }
  const id = change.kind === 'drop' ? change.id : change.item.id;
  const others = list.filter((item) => item.id !== id);
  return change.kind === 'drop' ? others : soonestFirst([...others, change.item]);
}

/** The account's scheduled window takes {@link action}. */
function applyScheduledAction(state: AppState, action: ScheduledAction): AppState {
  const { accountKey, change } = action;
  const id = windowId({ kind: 'scheduled', accountKey, target: null });
  const before = state.buffers.get(id);
  const scheduled = changed(before?.scheduled, change);
  if (before === undefined || scheduled === undefined) {
    return state;
  }
  return { ...state, buffers: putBuffer(state.buffers, id, { ...before, scheduled }) };
}

/** The window of a list kind takes what its action brings. */
export function applyListAction(state: AppState, action: FollowAction | ScheduledAction): AppState {
  return action.type === 'followPages'
    ? applyFollowAction(state, action)
    : applyScheduledAction(state, action);
}
