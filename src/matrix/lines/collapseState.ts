/**
 * Folds a long run of join and leave lines into one summary line, so a
 * big room's sync of arrivals does not bury the conversation. The caller
 * hands over the lines of one sync, in order.
 */
import type { MatrixStateLine, MatrixStateSummary } from './stateTypes';
import { t } from '../../i18n/translate';

/** A run of this many join or leave lines or more is folded. */
const COLLAPSE_RUN = 5;

/** What the collapse leaves in a list of lines. */
export type CollapsedLine = MatrixStateLine | MatrixStateSummary;

/** The summary line of a run that starts with {@link first}: "N joined, M left". */
function summaryOf(first: MatrixStateLine, run: readonly MatrixStateLine[]): MatrixStateSummary {
  const joined = run.filter((line) => line.membershipChange === 'joined').length;
  return {
    kind: 'summary',
    eventId: first.eventId,
    ts: first.ts,
    text: `* ${t('matrix.state_summary', { joined, left: run.length - joined })}`,
    lines: run,
  };
}

/** Closes {@link run}: its lines as they are when it is short, else the one summary. */
function closeRun(run: readonly MatrixStateLine[]): readonly CollapsedLine[] {
  const [first] = run;
  return first !== undefined && run.length >= COLLAPSE_RUN ? [summaryOf(first, run)] : run;
}

/**
 * {@link lines} with each run of five or more consecutive join or leave lines
 * replaced by one {@link MatrixStateSummary}. Any other line, an invite or a
 * profile change among them, ends a run and stays as it is.
 */
export function collapseMembership(lines: readonly MatrixStateLine[]): readonly CollapsedLine[] {
  const out: CollapsedLine[] = [];
  let run: MatrixStateLine[] = [];
  for (const line of lines) {
    if (line.membershipChange === null) {
      out.push(...closeRun(run), line);
      run = [];
    } else {
      run.push(line);
    }
  }
  return [...out, ...closeRun(run)];
}
