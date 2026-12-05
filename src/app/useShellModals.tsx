/**
 * The modal boxes the shell raises itself (WFE-271, WFE-282): the account
 * picker, the report dialog, the question before a list is deleted and the error
 * alert. A route overlay that is open keeps the keyboard from all of them, the
 * report dialog waits for the picker, the question for both and the alert for
 * all three, so at most one box is ever on screen. Root renders the fragment
 * the hook hands back.
 */

import type { JSX } from 'react';

import { useAccountPicker } from './useAccountPicker';
import { useErrorAlert } from './useErrorAlert';
import type { LineRestorer } from './useLineRestoreApi';
import { useReportDialog } from './useReportDialog';
import { useAppState } from '../state/StateContext';
import { ListDeleteDialog } from '../views/ListDeleteDialog';

/** The picker, the report dialog, the question and the alert, each present only when it may have the keyboard. */
export function useShellModals(routeOverlayOpen: boolean, restore: LineRestorer): JSX.Element {
  const { listDelete } = useAppState();
  const picker = useAccountPicker(routeOverlayOpen, restore);
  const blocked = routeOverlayOpen || picker !== null;
  const report = useReportDialog(blocked);
  const ask = blocked || report !== null ? null : listDelete;
  const alert = useErrorAlert(blocked || report !== null || ask !== null);
  return (
    <>
      {picker}
      {report}
      {ask === null ? null : <ListDeleteDialog ask={ask} />}
      {alert}
    </>
  );
}
