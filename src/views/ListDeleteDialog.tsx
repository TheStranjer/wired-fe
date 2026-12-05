/**
 * The question `/list delete` and the lists window's Delete button raise
 * before a list is gone. Confirming deletes it, drops it from the lists the
 * app holds and closes the windows showing its timeline.
 */
import type { JSX } from 'react';

import { deleteList } from '../api/endpoints/lists';
import { describeApiError } from '../api/errors';
import { useT } from '../i18n/I18nProvider';
import { t } from '../i18n/translate';
import { printAction } from '../state/appState';
import type { ListDeleteAsk } from '../state/lists';
import { listCloses } from '../state/listWindow';
import { useRefreshDeps } from '../state/RefreshContext';
import { type RefreshDeps, withFreshToken } from '../state/refreshSession';
import { ConfirmDialog } from '../ui/ConfirmDialog';

/** Deletes the list the confirmed question named, or prints why it could not be. */
async function deleteAsked(deps: RefreshDeps, { accountKey, list }: ListDeleteAsk): Promise<void> {
  const gone = await withFreshToken(
    deps,
    accountKey,
    async (session) => await deleteList(session, list.id),
  );
  if (!gone.ok) {
    deps.dispatch(printAction(null, 'error', describeApiError(gone.error)));
    return;
  }
  const state = deps.getState();
  const left = (state.lists.get(accountKey) ?? []).filter((each) => each.id !== list.id);
  deps.dispatch({ type: 'lists', accountKey, lists: left });
  for (const action of listCloses(state.windows.windows, accountKey, list.id)) {
    deps.dispatch({ type: 'windows', action });
  }
  deps.dispatch(printAction(null, 'info', t('views.list_delete.done', { title: list.title })));
}

/** The modal box asking whether to delete the list of {@link ListDeleteAsk}. */
export function ListDeleteDialog({ ask }: { readonly ask: ListDeleteAsk }): JSX.Element {
  const translate = useT();
  const deps = useRefreshDeps();
  const close = (): void => {
    deps.dispatch({ type: 'askListDelete', ask: null });
  };
  return (
    <ConfirmDialog
      confirmLabel={translate('views.list_delete.confirm')}
      danger
      message={translate('views.list_delete.message')}
      onCancel={close}
      onConfirm={() => {
        close();
        void deleteAsked(deps, ask);
      }}
      title={translate('views.list_delete.title', { title: ask.list.title })}
    />
  );
}
