/**
 * What the app knows about lists: each account's lists as last read, the
 * deletion waiting for an answer, and a counter that moves whenever somebody's
 * membership changes, so whatever shows checkmarks reads them again. Also the
 * one way a list named by id or title is found.
 */
import type { AppState } from './appState';
import type { List } from '../api/schemas/list';

/** A deletion waiting to be confirmed. */
export type ListDeleteAsk = {
  readonly accountKey: string;
  readonly list: List;
};

/** The app state's lists part. */
export type ListsSlice = {
  /** Each account's lists as last read, by account key. */
  readonly lists: ReadonlyMap<string, readonly List[]>;
  readonly listDelete: ListDeleteAsk | null;
  readonly membershipRevision: number;
};

/** One thing that can happen to the lists. */
export type ListsAction =
  | { readonly type: 'lists'; readonly accountKey: string; readonly lists: readonly List[] }
  | { readonly type: 'askListDelete'; readonly ask: ListDeleteAsk | null }
  | { readonly type: 'listMembership' };

/** Nothing read, nothing asked. */
export function initialLists(): ListsSlice {
  return { lists: new Map<string, readonly List[]>(), listDelete: null, membershipRevision: 0 };
}

/** The action types of {@link ListsAction}, every one of them by name. */
const LISTS_ACTION_TYPES: Record<ListsAction['type'], true> = {
  lists: true,
  askListDelete: true,
  listMembership: true,
};

/** Whether an action of this type is the lists'. */
export function isListsAction(action: { readonly type: string }): action is ListsAction {
  return Object.hasOwn(LISTS_ACTION_TYPES, action.type);
}

/** The transition of one {@link ListsAction}. */
export function listsReducer(state: AppState, action: ListsAction): AppState {
  switch (action.type) {
    case 'lists':
      return { ...state, lists: new Map(state.lists).set(action.accountKey, action.lists) };
    case 'askListDelete':
      return state.listDelete === action.ask ? state : { ...state, listDelete: action.ask };
    case 'listMembership':
      return { ...state, membershipRevision: state.membershipRevision + 1 };
  }
}

/** {@link text} without the double quotes around it, if it has them. */
export function unquoted(text: string): string {
  return text.length > 1 && text.startsWith('"') && text.endsWith('"') ? text.slice(1, -1) : text;
}

/** The list {@link ref} names: by exact id, else by title in any case; null when none is. */
export function findList(lists: readonly List[], ref: string): List | null {
  const wanted = unquoted(ref.trim());
  const title = wanted.toLowerCase();
  return (
    lists.find((list) => list.id === wanted) ??
    lists.find((list) => list.title.toLowerCase() === title) ??
    null
  );
}
