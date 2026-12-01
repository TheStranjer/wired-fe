/**
 * One Matrix state line in a room's log (decision 15): the clock and the
 * muted `* alice joined` text, in either density. Plain text only; the words
 * of a state event are never HTML. A tombstone line's text is a button when
 * the caller says what joining the new room does (WFE-412).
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
  /** Called with the replacement room and the sender of a tombstone line that is clicked; absent, the line is plain text. */
  readonly onJoinReplacement?: (replacement: string, sender: string) => void;
}): JSX.Element {
  const { line, clockFormat, onJoinReplacement } = props;
  const replacement = line.replacementRoomId;
  const text =
    replacement === null || onJoinReplacement === undefined ? (
      line.text
    ) : (
      <button
        className={styles['stateButton']}
        onClick={() => {
          onJoinReplacement(replacement, line.sender.userId);
        }}
        type="button"
      >
        {line.text}
      </button>
    );
  return (
    <div className={[styles['line'], styles['state']].join(' ')}>
      <Timestamp date={new Date(line.ts)} format={clockFormat} /> {text}
    </div>
  );
}
