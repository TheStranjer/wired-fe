/**
 * The listen lines of a window's buffer (decision 23): the transition that
 * puts a page of an account's listens on the scrollback. The API answers newest
 * first while the buffer keeps its lines oldest first, so each page is turned
 * around, as bufferPosts does its statuses. Listens get no label. Pure.
 */

import { type Buffer, capLines, type ListenLineData } from './buffer';
import type { Where } from './bufferPosts';
import type { Scrobble } from '../api/schemas/scrobble';

/**
 * Put a page of listens (newest first) under the existing lines (`newer`) or
 * above them (`older`), skipping the ones already shown or repeated in the
 * page. The same buffer comes back when nothing new arrived.
 */
export function addListens(buffer: Buffer, listens: readonly Scrobble[], where: Where): Buffer {
  const taken = new Set(buffer.lines.map((line) => line.key));
  const fresh: ListenLineData[] = [];
  for (const scrobble of listens) {
    const key = `listen:${scrobble.id}`;
    if (!taken.has(key)) {
      taken.add(key);
      fresh.unshift({ kind: 'listen', key, scrobble });
    }
  }
  if (fresh.length === 0) {
    return buffer;
  }
  const merged = where === 'newer' ? [...buffer.lines, ...fresh] : [...fresh, ...buffer.lines];
  return { ...buffer, lines: capLines(merged) };
}
