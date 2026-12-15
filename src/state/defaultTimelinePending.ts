/**
 * Whether the default timeline is still to be opened (WFE-502, decision 28): a
 * desk with no saved layout starts with it set, and the hook in
 * src/app/useDefaultTimeline clears it once the timeline is open or known to
 * be unavailable. Not persisted: a reload with a saved desk never sets it.
 */

/** The action that sets or clears the pending flag. */
export type DefaultTimelinePendingAction = {
  readonly type: 'defaultTimelinePending';
  readonly pending: boolean;
};

/** The part of the app state this slice owns. */
export type DefaultTimelinePendingSlice = { readonly defaultTimelinePending: boolean };

/** {@link state} after {@link action}; the same state when the flag already is as asked. */
export function defaultTimelinePendingReducer<S extends DefaultTimelinePendingSlice>(
  state: S,
  action: DefaultTimelinePendingAction,
): S {
  return state.defaultTimelinePending === action.pending
    ? state
    : { ...state, defaultTimelinePending: action.pending };
}
