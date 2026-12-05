/**
 * The pinned footer of a scrollback (WFE-459): which lines make it up, and how
 * new lines join the bottom of the list without going below it.
 */

import type { LineData } from './buffer';

/** Whether {@link line} belongs to the pinned footer. */
export function isPinned(line: LineData): boolean {
  return line.kind === 'post' && line.pinned === true;
}

/** {@link lines} with {@link added} at the bottom, above the pinned footer if there is one. */
export function joinBottom(
  lines: readonly LineData[],
  added: readonly LineData[],
): readonly LineData[] {
  const footer = lines.findIndex(isPinned);
  return footer < 0 ? [...lines, ...added] : lines.toSpliced(footer, 0, ...added);
}
