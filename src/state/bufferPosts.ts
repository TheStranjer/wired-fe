/**
 * The post lines of a window's buffer: the transitions that put statuses on
 * the scrollback, update them and take them away (AGENTS.md "Windows, like IRC
 * buffers"). APIs return statuses newest first while the buffer keeps its lines
 * oldest first, so {@link addStatuses} turns each batch around; every status id
 * that joins gets its window label in the order it is added, and the shown
 * quote of a line is labelled right after its quoter so commands can name it
 * too. Like the rest of src/state these functions are pure, and each returns
 * the very same buffer when its request matches nothing, so callers can compare
 * by identity.
 */

import { type Buffer, capLines, type LineData, type PostLineData } from './buffer';
import { joinBottom } from './bufferFooter';
import type { Status } from '../api/schemas/status';
import { assignLabel, type LabelBook } from '../windows/labels';

/** Where a fetched page joins: either end of the scrollback, or its pinned footer. */
export type Where = 'newer' | 'older' | 'pinned';

/**
 * The key of the post line carrying status `id`, stable for the buffer's
 * life. Exported so a loader that must select one status's line (a thread's
 * target, src/features/thread) names the very key the buffer grew for it.
 */
export function postKey(id: string): string {
  return `post:${id}`;
}

/** Whether this line shows status `id`: directly, or as the post it boosts. */
function showsStatus(line: LineData, id: string): boolean {
  return line.kind === 'post' && (line.status.id === id || line.status.reblog?.id === id);
}

/**
 * The statuses that have no post line yet, in API order: ids the buffer
 * already carries under `post:<id>` and repeats inside the batch are skipped.
 */
function freshStatuses(lines: readonly LineData[], statuses: readonly Status[]): Status[] {
  const taken = new Set<string>();
  for (const line of lines) {
    if (line.kind === 'post') {
      taken.add(line.key);
    }
  }
  const fresh: Status[] = [];
  for (const status of statuses) {
    const key = postKey(status.id);
    if (!taken.has(key)) {
      taken.add(key);
      fresh.push(status);
    }
  }
  return fresh;
}

/** The quote a post line shows: a boost quotes through its original, a plain
 * status with its own. Exported for the label lookup, which must answer for
 * exactly the quotes the book was grown with. */
export function shownQuote(status: Status): Status | null {
  return (status.reblog ?? status).quote;
}

/**
 * The post lines for `chronological` (oldest first) and the label book grown
 * by each status id — and by its shown quote's, right after — in the order
 * their lines join the buffer.
 */
function labelLines(
  labels: LabelBook,
  chronological: readonly Status[],
  accountKey: string | null,
): readonly [PostLineData[], LabelBook] {
  const lines: PostLineData[] = [];
  let book = labels;
  for (const status of chronological) {
    [book] = assignLabel(book, status.id);
    const quoted = shownQuote(status);
    if (quoted !== null) {
      [book] = assignLabel(book, quoted.id);
    }
    lines.push({ kind: 'post', key: postKey(status.id), status, accountKey });
  }
  return [lines, book];
}

/** {@link buffer} with {@link added} as its pinned footer, at the very bottom, marked filled. */
function withFooter(buffer: Buffer, added: readonly PostLineData[], labels: LabelBook): Buffer {
  const footer = added.map((line): PostLineData => ({ ...line, pinned: true }));
  return { ...buffer, labels, lines: capLines([...buffer.lines, ...footer]), pinsLoaded: true };
}

/**
 * Put a page of statuses on the scrollback. `statuses` is in API order, newest
 * first: the ones already shown or repeated in the batch are skipped, the rest
 * are reversed into chronological order, labelled in the order they are added,
 * and appended under the existing lines (`newer`, above any pinned footer),
 * prepended above them (`older`) or made the pinned footer (`pinned`); the
 * result is capped. The same buffer comes back when nothing new arrived at
 * either end. Every line that joins records `accountKey`, the account that
 * fetched it (decision 14); {@link addStatuses} is this for an unknown account.
 */
export function addStatusesAs(
  accountKey: string | null,
): (buffer: Buffer, statuses: readonly Status[], where: Where) => Buffer {
  return (buffer, statuses, where) => {
    const chronological = freshStatuses(buffer.lines, statuses).toReversed();
    if (chronological.length === 0 && where !== 'pinned') {
      return buffer;
    }
    const [lines, labels] = labelLines(buffer.labels, chronological, accountKey);
    if (where === 'pinned') {
      return withFooter(buffer, lines, labels);
    }
    const merged =
      where === 'newer' ? joinBottom(buffer.lines, lines) : [...lines, ...buffer.lines];
    return { ...buffer, labels, lines: capLines(merged) };
  };
}

/** {@link addStatusesAs} for lines whose fetching account is unknown (`accountKey` null). */
export const addStatuses = addStatusesAs(null);

/** {@link next}, keeping the Connected reasons {@link old} arrived with when {@link next} has none. */
function withReasonsOf(old: Status, next: Status): Status {
  return old.connected_reasons === undefined || next.connected_reasons !== undefined
    ? next
    : { ...next, connected_reasons: old.connected_reasons };
}

/**
 * Report a changed status to the scrollback: every line showing it directly
 * gets the new status (keeping the Connected reasons it arrived with, which an
 * update doesn't carry), every line boosting it keeps boosting it, now the new
 * one. Lines of other kinds pass through untouched, and the same buffer comes
 * back when no line shows this id.
 */
export function replaceStatus(buffer: Buffer, status: Status): Buffer {
  const shown = buffer.lines.some((line) => showsStatus(line, status.id));
  if (!shown) {
    return buffer;
  }
  const lines = buffer.lines.map((line): LineData => {
    if (line.kind === 'post' && line.status.id === status.id) {
      return { ...line, status: withReasonsOf(line.status, status) };
    }
    if (line.kind === 'post' && line.status.reblog?.id === status.id) {
      return { ...line, status: { ...line.status, reblog: status } };
    }
    return line;
  });
  return { ...buffer, lines };
}

/**
 * Report a deleted status to the scrollback: the lines showing it, directly or
 * through a boost, come off, and the selection clears when it stood on one of
 * them. The same buffer comes back when no line shows this id.
 */
export function removeStatus(buffer: Buffer, id: string): Buffer {
  const lines = buffer.lines.filter((line) => !showsStatus(line, id));
  if (lines.length === buffer.lines.length) {
    return buffer;
  }
  const selected = buffer.selectedKey;
  const selectedShown =
    selected !== null &&
    buffer.lines.some((line) => line.key === selected && showsStatus(line, id));
  return { ...buffer, lines, selectedKey: selectedShown ? null : selected };
}
