/**
 * The Matrix side of the post target resolvers (WFE-385, decision 6): in a
 * room window, a label (`a3`) names a message of that room, not a fedi post.
 * {@link resolveMatrixTarget} turns the label into
 * `{ kind: 'matrix', accountKey, roomId, eventId }`, the entry the room's
 * timeline holds for it and the argument text left over. Outside a room window
 * it answers null and the fedi resolution carries on. The fedi commands that
 * cannot act on a message refuse it in one line ({@link isMatrixLabel}).
 */

import type { CommandContext } from './types';
import { splitFirstWord } from './words';
import { t } from '../i18n/translate';
import { type Result, err, ok } from '../lib/result';
import type { MatrixRoom } from '../state/matrixSyncRoom';
import type { TimelineEntry } from '../state/matrixTimelineTypes';
import { matrixUserId, roomOf } from '../state/roomWindow';
import { activeBuffer } from '../state/selectors';
import { idForLabel } from '../windows/labels';
import { activeWindow } from '../windows/model';

/** A first argument word that could be a label: letters, then digits. */
export const LABEL_WORD = /^[a-z]+[0-9]$/iu;

/** The message a command acts on, and what to do with it. */
export type MatrixTarget = {
  readonly kind: 'matrix';
  readonly accountKey: string;
  readonly roomId: string;
  readonly eventId: string;
  /** The label as the reader typed it. */
  readonly label: string;
  /** The argument text after the label. */
  readonly rest: string;
  /** What the room's timeline holds of the message. */
  readonly entry: TimelineEntry;
  readonly room: MatrixRoom;
  /** The acting account's Matrix user id. */
  readonly userId: string;
};

/** Whether {@link word} is a label the active room window gave a message. */
export function isMatrixLabel(context: CommandContext, word: string): boolean {
  const { state } = context;
  const win = activeWindow(state.windows);
  return win.ref.kind === 'room' && idForLabel(activeBuffer(state).labels, word) !== undefined;
}

/** The label and the text after it of {@link args}, and what the room's timeline holds under that label. */
function labelled(
  ask: { readonly args: string; readonly command: string },
  context: CommandContext,
  room: MatrixRoom,
): Result<{ label: string; rest: string; eventId: string; entry: TimelineEntry }, string> {
  const [label, rest] = splitFirstWord(ask.args);
  if (!LABEL_WORD.test(label)) {
    return err(t('commands.matrix.label_needed', { command: ask.command }));
  }
  const eventId = idForLabel(activeBuffer(context.state).labels, label) ?? '';
  const entry = room.timeline.byId.get(eventId);
  return entry === undefined
    ? err(t('commands.matrix.no_message', { label }))
    : ok({ label, rest, eventId, entry });
}

/**
 * The message {@link args} names in the active room window, for the command
 * {@link command}; null when the active window is not a room, so the fedi
 * resolution applies. Without a label, a label no message answers to, or a
 * room that has not loaded, it is the refusal to show.
 */
export function resolveMatrixTarget(
  args: string,
  context: CommandContext,
  command: string,
): Result<MatrixTarget, string> | null {
  const { state } = context;
  const win = activeWindow(state.windows);
  if (win.ref.kind !== 'room') {
    return null;
  }
  const room = roomOf(state, win);
  const { accountKey } = win.ref;
  if (room === null || accountKey === null) {
    return err(t('commands.room.unavailable'));
  }
  const found = labelled({ args, command }, context, room);
  if (!found.ok) {
    return found;
  }
  const userId = matrixUserId(state, accountKey);
  return ok({
    kind: 'matrix',
    accountKey,
    roomId: room.state.roomId,
    room,
    userId,
    ...found.value,
  });
}
