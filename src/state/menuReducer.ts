/**
 * The one reducer of the three menu slices: the account picker, the start menu
 * and the language list. `reducer.ts` hands them every menu action here.
 */
import { type AccountPickAction, accountPickReducer } from './accountPick';
import type { AppState } from './appState';
import { type LanguageMenuAction, languageMenuReducer } from './languageMenu';
import { type StartMenuAction, startMenuReducer } from './startMenu';

/** The account picker, start menu and language list actions. */
export type MenuAction = AccountPickAction | StartMenuAction | LanguageMenuAction;

/** The action types of {@link MenuAction}. */
const MENU_ACTION_TYPES: ReadonlySet<string> = new Set([
  'openAccountPick',
  'closeAccountPick',
  'startMenu',
  'languageMenu',
]);

/** Whether this action is one of the menus'. */
export function isMenuAction<A extends { readonly type: string }>(
  action: A,
): action is Extract<A, MenuAction> {
  return MENU_ACTION_TYPES.has(action.type);
}

/** The transition of one account picker, start menu or language list action. */
export function menuReducer(state: AppState, action: MenuAction): AppState {
  switch (action.type) {
    case 'openAccountPick':
    case 'closeAccountPick':
      return accountPickReducer(state, action);
    case 'startMenu':
      return startMenuReducer(state, action);
    case 'languageMenu':
      return languageMenuReducer(state, action);
  }
}
