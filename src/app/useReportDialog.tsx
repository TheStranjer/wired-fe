/**
 * The report dialog of the shell (decision 24): while the state holds an open
 * report whose account is still signed in, its box; like the account picker it
 * waits while another modal holds the keyboard.
 */

import type { JSX } from 'react';

import { ReportHost } from '../features/report/ReportHost';
import { sessionFor } from '../state/selectors';
import { useAppDispatch, useAppState } from '../state/StateContext';

/** The box for the open report, or null. */
export function useReportDialog(otherModalOpen: boolean): JSX.Element | null {
  const state = useAppState();
  const dispatch = useAppDispatch();
  const { report } = state;
  const session = report === null ? null : sessionFor(state, report.accountKey);
  if (report === null || session === null || otherModalOpen) {
    return null;
  }
  return (
    <ReportHost
      onClose={() => {
        dispatch({ type: 'report', request: null });
      }}
      request={report}
      session={session}
    />
  );
}
