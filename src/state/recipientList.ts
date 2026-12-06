/**
 * The recipient list's state (WFE-478): which reply composer's list of
 * recipients is open, by window id, or null while none is. The line above the
 * text, `/recipients` and its hotkey ask for the same transition. Closing a
 * window's list leaves another window's open list alone. Not persisted and
 * not synced: a list never outlives its page.
 */

/** The action that opens ({@link open}) or closes the list of window {@link windowId}. */
export type RecipientListAction = {
  readonly type: 'recipientList';
  readonly windowId: string;
  readonly open: boolean;
};

/** The part of the app state the list owns. */
export type RecipientListSlice = { readonly recipientList: string | null };

/** The window whose list is open after {@link action}, given {@link current}. */
function listAfter(current: string | null, action: RecipientListAction): string | null {
  if (action.open) {
    return action.windowId;
  }
  return current === action.windowId ? null : current;
}

/** {@link state} after {@link action}; the same state when the list already is as asked. */
export function recipientListReducer<S extends RecipientListSlice>(
  state: S,
  action: RecipientListAction,
): S {
  const recipientList = listAfter(state.recipientList, action);
  return recipientList === state.recipientList ? state : { ...state, recipientList };
}
