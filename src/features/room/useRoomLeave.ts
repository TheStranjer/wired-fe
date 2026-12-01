/**
 * What the room window's Leave button does (WFE-372, decision 6): run `/part`
 * through the line runner (./useRoomLine), as typing it would, so command and
 * click stay one path.
 */

import { useRoomLine } from './useRoomLine';
import type { WindowState } from '../../windows/model';

/** The command line the button runs. */
const PART_LINE = '/part';

/** The handler of the Leave button of the room window {@link win}. */
export function useRoomLeave(win: WindowState): () => void {
  const run = useRoomLine(win.id);
  return () => {
    run(PART_LINE);
  };
}
