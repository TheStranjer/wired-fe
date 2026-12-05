/**
 * The windows of lists: a list's timeline (`{ kind: 'list', target: <list id> }`,
 * titled `list · <title>`) and, after a list is renamed or deleted, what
 * happens to the windows already showing it.
 */
import type { OpenAction } from './placement';
import type { List } from '../api/schemas/list';
import { t } from '../i18n/translate';
import type { WindowState } from '../windows/model';
import type { WindowsAction } from '../windows/reducer';

/** The title of the window that shows the list called {@link title}. */
function listWindowTitle(title: string): string {
  return t('state.list_window_title', { title });
}

/** The window-list transition that opens the timeline of {@link list} of {@link accountKey}. */
export function listWindowOpen(list: Pick<List, 'id' | 'title'>, accountKey: string): OpenAction {
  return {
    type: 'open',
    ref: { kind: 'list', accountKey, target: list.id },
    title: listWindowTitle(list.title),
  };
}

/** The windows among {@link windows} that show the list {@link id} of {@link accountKey}. */
function showing(
  windows: readonly WindowState[],
  accountKey: string,
  id: string,
): readonly WindowState[] {
  return windows.filter(
    ({ ref }) => ref.kind === 'list' && ref.accountKey === accountKey && ref.target === id,
  );
}

/** The transitions that retitle the windows of {@link list} after its new title. */
export function listRetitles(
  windows: readonly WindowState[],
  accountKey: string,
  list: Pick<List, 'id' | 'title'>,
): readonly WindowsAction[] {
  const title = listWindowTitle(list.title);
  return showing(windows, accountKey, list.id).map(({ id }) => ({ type: 'retitle', id, title }));
}

/** The transitions that close the windows of the list {@link listId}. */
export function listCloses(
  windows: readonly WindowState[],
  accountKey: string,
  listId: string,
): readonly WindowsAction[] {
  return showing(windows, accountKey, listId).map(({ id }) => ({ type: 'close', id }));
}
