/**
 * The modal boxes the shell raises itself (WFE-271, WFE-282): the account
 * picker, the question before a list is deleted and the error alert. A route
 * overlay that is open keeps the keyboard from all of them, the question waits
 * for the picker and the alert for both, so at most one box is ever on screen.
 * Root renders the fragment the hook hands back.
 */

import type { JSX } from 'react';

import { useAccountPicker } from './useAccountPicker';
import { useErrorAlert } from './useErrorAlert';
import type { LineRestorer } from './useLineRestoreApi';
import { useAppState } from '../state/StateContext';
import { ListDeleteDialog } from '../views/ListDeleteDialog';

/** The picker, the question and the alert, each present only when it may have the keyboard. */
export function useShellModals(routeOverlayOpen: boolean, restore: LineRestorer): JSX.Element {
  const { listDelete } = useAppState();
  const picker = useAccountPicker(routeOverlayOpen, restore);
  const blocked = routeOverlayOpen || picker !== null;
  const ask = blocked ? null : listDelete;
  const alert = useErrorAlert(blocked || ask !== null);
  return (
    <>
      {picker}
      {ask === null ? null : <ListDeleteDialog ask={ask} />}
      {alert}
    </>
  );
}
