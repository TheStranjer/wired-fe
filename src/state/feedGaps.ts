/**
 * Where a feed's client messages go (decision 21): below the items, except the
 * gap lines of a catch-up, which stay between what was loaded before and the
 * newer block, however often the feed is merged again.
 */

import type { LineData, SystemLineData } from './buffer';

/** The moment a post or notification line shows, in ms; any other line has none. */
function momentOf(line: LineData): number {
  if (line.kind === 'system' || line.kind === 'listen') {
    return Number.NEGATIVE_INFINITY;
  }
  return Date.parse(line.kind === 'post' ? line.status.created_at : line.notification.created_at);
}

/**
 * {@link items} (oldest first) with {@link system} laid in: each gap line before
 * the first item at or after its moment, every other message at the bottom.
 */
export function withSystemLines(
  items: readonly LineData[],
  system: readonly SystemLineData[],
): readonly LineData[] {
  const lines: LineData[] = [...items];
  const plain: LineData[] = [];
  for (const message of system) {
    const { gapAt } = message;
    if (gapAt === undefined) {
      plain.push(message);
    } else {
      const at = lines.findIndex((line) => momentOf(line) >= gapAt);
      lines.splice(at < 0 ? lines.length : at, 0, message);
    }
  }
  return [...lines, ...plain];
}
