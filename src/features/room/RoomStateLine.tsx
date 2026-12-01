/**
 * A state line of a room window's log (WFE-412): the shared state line, whose
 * tombstone text is a button that runs the same `/join` line as the header
 * notice (./ReplacedNotice), through the line runner.
 */

import type { JSX } from 'react';

import { joinReplacementLine } from './replacement';
import { useRoomLine } from './useRoomLine';
import type { ClockFormat } from '../../lib/time';
import type { MatrixStateLine } from '../../matrix/lines/stateTypes';
import { MatrixStateLineView } from '../../views/MatrixStateLineView';

/** The state line {@link line} of the room window {@link windowId}. */
export function RoomStateLine(props: {
  readonly line: MatrixStateLine;
  readonly clockFormat: ClockFormat;
  readonly windowId: string;
}): JSX.Element {
  const run = useRoomLine(props.windowId);
  return (
    <MatrixStateLineView
      clockFormat={props.clockFormat}
      line={props.line}
      onJoinReplacement={(replacement, sender) => {
        run(joinReplacementLine(replacement, sender));
      }}
    />
  );
}
