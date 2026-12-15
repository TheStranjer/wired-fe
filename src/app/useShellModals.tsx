/**
 * The modal boxes the shell raises itself (WFE-271, WFE-282): the account
 * picker, the report dialog, the question before a list is deleted, the reading
 * place question (decision 22), the error alert and the Connected consent
 * question (decision 28). A route overlay that is open keeps the keyboard from
 * them, and each waits for those before it, so at most one box is ever on
 * screen. Root renders the fragment the hook hands back.
 */

import type { JSX } from 'react';

import { useAccountPicker } from './useAccountPicker';
import { useConsentDialog } from './useConsentDialog';
import { useErrorAlert } from './useErrorAlert';
import type { LineRestorer } from './useLineRestoreApi';
import { usePlaceSync } from './usePlaceSync';
import { useReportDialog } from './useReportDialog';
import { useAppState } from '../state/StateContext';
import { ListDeleteDialog } from '../views/ListDeleteDialog';

/** The picker, the report dialog, the questions and the alert, each present only when it may have the keyboard. */
export function useShellModals(routeOverlayOpen: boolean, restore: LineRestorer): JSX.Element {
  const { listDelete } = useAppState();
  const picker = useAccountPicker(routeOverlayOpen, restore);
  const blocked = routeOverlayOpen || picker !== null;
  const report = useReportDialog(blocked);
  const ask = blocked || report !== null ? null : listDelete;
  const taken = blocked || report !== null || ask !== null;
  const place = usePlaceSync(taken);
  const alert = useErrorAlert(taken || place !== null);
  const consent = useConsentDialog(taken || place !== null || alert !== null);
  return (
    <>
      {picker}
      {report}
      {ask === null ? null : <ListDeleteDialog ask={ask} />}
      {place}
      {alert}
      {consent}
    </>
  );
}
