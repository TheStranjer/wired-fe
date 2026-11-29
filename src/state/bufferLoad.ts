/**
 * The load transition of a window's buffer: where its own content stands, and
 * the paging fields that come with that. Split from ./bufferActions, which
 * routes the action to it; pure, and the very same buffer when nothing changes.
 */
import type { Buffer, BufferLoad } from './buffer';
import type { PageCursor } from '../api/pagination';

/** What a `load` action says: the load state, and the paging fields when it names them. */
export type LoadChange = {
  readonly load: BufferLoad;
  readonly olderCursor?: PageCursor | null;
  readonly exhausted?: boolean;
};

/** Whether the three fields {@link applyLoad} owns already agree. */
function sameLoad(one: Buffer, two: Buffer): boolean {
  return (
    one.load === two.load && one.olderCursor === two.olderCursor && one.exhausted === two.exhausted
  );
}

/** The window's load state, and the paging fields that came with it. */
export function applyLoad(buffer: Buffer, action: LoadChange): Buffer {
  const next: Buffer = {
    ...buffer,
    ...(action.olderCursor === undefined ? {} : { olderCursor: action.olderCursor }),
    ...(action.exhausted === undefined ? {} : { exhausted: action.exhausted }),
    load: action.load,
  };
  return sameLoad(buffer, next) ? buffer : next;
}
