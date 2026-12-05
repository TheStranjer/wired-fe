/**
 * The modal boxes the shell raises itself (WFE-271, WFE-282): the account
 * picker, the report dialog and the error alert. A route overlay that is open
 * keeps the keyboard from them, the report dialog waits for the picker and the
 * alert for both, so at most one box is ever on screen. Root renders the fragment the hook hands back.
 */

import type { JSX } from 'react';

import { useAccountPicker } from './useAccountPicker';
import { useErrorAlert } from './useErrorAlert';
import type { LineRestorer } from './useLineRestoreApi';
import { useReportDialog } from './useReportDialog';

/** The picker, the report dialog and the alert, each present only when it may have the keyboard. */
export function useShellModals(routeOverlayOpen: boolean, restore: LineRestorer): JSX.Element {
  const picker = useAccountPicker(routeOverlayOpen, restore);
  const report = useReportDialog(routeOverlayOpen || picker !== null);
  const alert = useErrorAlert(routeOverlayOpen || picker !== null || report !== null);
  return (
    <>
      {picker}
      {report}
      {alert}
    </>
  );
}
