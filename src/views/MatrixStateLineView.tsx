/**
 * One Matrix state line in a room's log (decision 15): the clock and the
 * muted `* alice joined` text, in either density. Plain text only; the words
 * of a state event are never HTML.
 */
import type { JSX } from 'react';

import styles from './MatrixLineView.module.css';
import type { ClockFormat } from '../lib/time';
import type { MatrixStateLine } from '../matrix/lines/stateTypes';
import { Timestamp } from '../ui/Timestamp';

/** The muted line of a state event. */
export function MatrixStateLineView(props: {
  readonly line: MatrixStateLine;
  readonly clockFormat: ClockFormat;
}): JSX.Element {
  const { line, clockFormat } = props;
  return (
    <div className={[styles['line'], styles['state']].join(' ')}>
      <Timestamp date={new Date(line.ts)} format={clockFormat} /> {line.text}
    </div>
  );
}
