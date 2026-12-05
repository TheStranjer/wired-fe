/**
 * What a reader (or a timer) asks of a window's loader, kept on its buffer as
 * counters the loader hook reacts to: older history, and catching up with what
 * is newer than the window shows (decision 21). Pure; each hands back the very
 * same buffer when there is nothing to ask.
 */

import type { Buffer } from './buffer';

/** One more ask for older history, unless the end is reached. */
export function askForOlder(buffer: Buffer): Buffer {
  return buffer.exhausted ? buffer : { ...buffer, olderRequests: buffer.olderRequests + 1 };
}

/**
 * One more ask to catch up. A buffer with no post or notification, or whose
 * first page is still to come, is left alone: the normal first load covers it.
 */
export function askToCatchUp(buffer: Buffer): Buffer {
  const waiting = buffer.load === 'idle' || buffer.load === 'loading';
  const empty = buffer.lines.every((line) => line.kind === 'system');
  return waiting || empty ? buffer : { ...buffer, catchUps: buffer.catchUps + 1 };
}
