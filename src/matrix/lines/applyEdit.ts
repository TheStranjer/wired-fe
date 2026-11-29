/**
 * Edits (`event_replacements`): an `m.replace` event is not a line. It
 * changes the text of the line it replaces.
 */
import { dressed, messageText, newContentOf, replacedId } from './content';
import type { MatrixLine } from './types';
import type { TimelineEvent } from '../../state/matrixTimelineTypes';

/** Whether `edit` may replace `line`: the same sender, and the line still has content. */
function mayReplace(line: MatrixLine, edit: TimelineEvent): boolean {
  return line.sender.userId === edit.sender && !line.redacted;
}

/** `line` with the text of `content` (an `m.new_content`), marked edited. */
function edited(line: MatrixLine, content: Readonly<Record<string, unknown>>): MatrixLine {
  const { text, unsafeHtml } = dressed(line.variant, line.sender.name, messageText(content, false));
  return { ...line, text, unsafeHtml, edited: true };
}

/**
 * `lines` with the line `edit` replaces carrying `m.new_content`'s text and
 * marked edited. An edit that is not one, names no line held, comes from
 * someone else than the original's sender or has no new content leaves the
 * lines as they were.
 */
export function applyEdit(
  lines: readonly MatrixLine[],
  edit: TimelineEvent,
): readonly MatrixLine[] {
  const target = replacedId(edit.content);
  const content = newContentOf(edit.content);
  if (target === null || content === null || typeof content['body'] !== 'string') {
    return lines;
  }
  return lines.map((line) =>
    line.eventId === target && mayReplace(line, edit) ? edited(line, content) : line,
  );
}
