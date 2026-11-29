/**
 * Labels for the lines of a Matrix room window (WFE-386, AGENTS.md "Every post
 * has a short label"): the window's label book gives each message event id the
 * next `[a3]`, in the order the ids are first offered, and a label then stays
 * with its event. A fedi buffer labels the statuses it adds; a room's lines are
 * derived from its timeline, so the view offers the ids it shows.
 */
import type { Buffer } from './buffer';
import { assignLabel } from '../windows/labels';

/** {@link buffer} with every id of {@link ids} labelled; the very same buffer when all of them were. */
export function labelEvents(buffer: Buffer, ids: readonly string[]): Buffer {
  const labels = ids.reduce((book, id) => assignLabel(book, id)[0], buffer.labels);
  return labels === buffer.labels ? buffer : { ...buffer, labels };
}
