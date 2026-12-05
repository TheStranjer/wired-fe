/**
 * What the app state holds about filters (decision 15), both in memory only:
 * each account's v1 filters, and the filtered posts the reader has opened this
 * session.
 */

import type { FilterV1 } from '../api/schemas/filter';
import type { Status } from '../api/schemas/status';

/** The two filter fields of the app state. */
export type FilterSlice = {
  /** Each signed-in account's v1 filters, by account key. */
  readonly filters: ReadonlyMap<string, readonly FilterV1[]>;
  /** The filtered posts standing open, by {@link shownKey}. */
  readonly shownFiltered: ReadonlySet<string>;
};

/** The starting state: nothing fetched, nothing opened. */
export const NO_FILTERS: FilterSlice = {
  filters: new Map<string, readonly FilterV1[]>(),
  shownFiltered: new Set<string>(),
};

/** An account's filters arrived, or the reader opened or closed a filtered post. */
export type FilterAction =
  | {
      readonly type: 'filters';
      readonly accountKey: string;
      readonly filters: readonly FilterV1[];
    }
  | { readonly type: 'toggleFiltered'; readonly key: string };

/** Whether an action is one of {@link filterReducer}'s. */
export function isFilterAction(action: { readonly type: string }): action is FilterAction {
  return action.type === 'filters' || action.type === 'toggleFiltered';
}

/** What a post stays opened under, in every window: the displayed status's uri. */
export function shownKey(status: Status): string {
  return (status.reblog ?? status).uri;
}

/** {@link state} after one filter action. */
export function filterReducer<S extends FilterSlice>(state: S, action: FilterAction): S {
  if (action.type === 'filters') {
    return { ...state, filters: new Map(state.filters).set(action.accountKey, action.filters) };
  }
  const shownFiltered = new Set(state.shownFiltered);
  if (!shownFiltered.delete(action.key)) {
    shownFiltered.add(action.key);
  }
  return { ...state, shownFiltered };
}
