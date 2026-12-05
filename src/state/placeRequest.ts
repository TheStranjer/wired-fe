/**
 * What `/place` asks of the shell (decision 22): check the reading places now,
 * or go straight to an account's. The command only asks; the shell, which
 * holds the session's places, answers and clears the request.
 */

/** One request; `windowId` is where the answer is printed. */
export type PlaceRequest =
  | { readonly kind: 'check'; readonly windowId: string }
  | { readonly kind: 'go'; readonly windowId: string; readonly accountKey: string };

/** The action that makes or clears a request. */
export type PlaceRequestAction = {
  readonly type: 'placeRequest';
  readonly request: PlaceRequest | null;
};

/** The part of the app state the request owns. */
export type PlaceRequestSlice = { readonly placeRequest: PlaceRequest | null };

/** {@link state} after {@link action}; the same state when nothing changes. */
export function placeRequestReducer<S extends PlaceRequestSlice>(
  state: S,
  action: PlaceRequestAction,
): S {
  return state.placeRequest === action.request ? state : { ...state, placeRequest: action.request };
}
