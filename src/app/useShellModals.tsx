/**
 * The modal boxes the shell raises itself (WFE-271, WFE-282): the account
 * picker, the report dialog, the reading place question (decision 22) and the
 * error alert. A route overlay that is open keeps the keyboard from them, each
 * waits for those before it, so at most one box is ever on screen. Root renders
 * the fragment the hook hands back.
 */

import type { JSX } from 'react';

import { useAccountPicker } from './useAccountPicker';
import { useErrorAlert } from './useErrorAlert';
import type { LineRestorer } from './useLineRestoreApi';
import { usePlaceSync } from './usePlaceSync';
import { useReportDialog } from './useReportDialog';

/** The picker, the report dialog, the place question and the alert, each present only when it may have the keyboard. */
export function useShellModals(routeOverlayOpen: boolean, restore: LineRestorer): JSX.Element {
  const picker = useAccountPicker(routeOverlayOpen, restore);
  const report = useReportDialog(routeOverlayOpen || picker !== null);
  const taken = routeOverlayOpen || picker !== null || report !== null;
  const place = usePlaceSync(taken);
  const alert = useErrorAlert(taken || place !== null);
  return (
    <>
      {picker}
      {report}
      {place}
      {alert}
    </>
  );
}
