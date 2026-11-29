/**
 * `/reply`, `/edit` and `/delete` on a Matrix message (WFE-385, decision 6):
 * the same commands as for fedi posts, resolved through ./matrixTarget when
 * the focused window is a room. Each answers null outside a room window, so
 * the fedi command carries on. A reply or an edit with text goes through
 * {@link CommandContext.post}, whose room window sends it with the relation
 * (`m.in_reply_to`, `m.replace`); with no text it fills the command line with
 * the command and the label, the Matrix counterpart of the fedi composer. An
 * edit is for the account's own messages only, refused here without sending.
 * A delete redacts: the account's own messages always, another user's when
 * the room's `redact` level allows it, with the reason when one is given.
 */

import { type MatrixTarget, resolveMatrixTarget } from './matrixTarget';
import { OK, fail, postOutcome } from './outcome';
import { describeRoomFailure } from './roomRefusal';
import type { CommandContext, CommandOutcome } from './types';
import { redactEvent } from '../api/matrix/send';
import { newTxnId } from '../api/matrix/txnId';
import { t } from '../i18n/translate';
import type { Draft, MatrixRelation } from '../state/draft';
import { canRedactOthers } from '../state/matrixRoomPower';
import { matrixMediaSession } from '../state/roomWindow';

/** The message {@link args} names for {@link command}, unless it is gone; null outside a room window. */
function liveTarget(
  args: string,
  context: CommandContext,
  command: string,
): CommandOutcome | MatrixTarget | null {
  const target = resolveMatrixTarget(args, context, command);
  if (target === null) {
    return null;
  }
  if (!target.ok) {
    return fail(target.error);
  }
  return target.value.entry.redacted
    ? fail(t('commands.matrix.already_deleted', { label: target.value.label }))
    : target.value;
}

/** Whether {@link answer} is a target rather than an outcome or nothing. */
function isTarget(answer: CommandOutcome | MatrixTarget | null): answer is MatrixTarget {
  return answer !== null && 'kind' in answer;
}

/** Fills the command line with `/{command} {label} `, for the reader to type the text after. */
function fill(context: CommandContext, command: string, target: MatrixTarget): CommandOutcome {
  context.setInput(`/${command} ${target.label} `);
  return OK;
}

/** `/reply <label> [text]` in a room window: the answer, or the line to type it on; null elsewhere. */
export async function matrixReply(
  args: string,
  context: CommandContext,
): Promise<CommandOutcome | null> {
  const target = liveTarget(args, context, 'reply');
  if (!isTarget(target)) {
    return target;
  }
  if (target.rest === '') {
    return fill(context, 'reply', target);
  }
  const relation: MatrixRelation = {
    kind: 'reply',
    eventId: target.eventId,
    userId: target.entry.event.sender,
  };
  return postOutcome(await context.post({ text: target.rest, relation }));
}

/** The draft that replaces {@link target}'s text with {@link text}, an action when it was one. */
function replacement(target: MatrixTarget): Draft {
  const relation: MatrixRelation = { kind: 'edit', eventId: target.eventId };
  const emote = target.entry.event.content['msgtype'] === 'm.emote';
  return { text: target.rest, relation, ...(emote ? { emote: true } : {}) };
}

/** `/edit <label> [text]` in a room window: the new text, or the line to type it on; null elsewhere. */
export async function matrixEdit(
  args: string,
  context: CommandContext,
): Promise<CommandOutcome | null> {
  const target = liveTarget(args, context, 'edit');
  if (!isTarget(target)) {
    return target;
  }
  if (target.entry.event.sender !== target.userId) {
    return fail(t('commands.matrix.edit_own_only'));
  }
  if (target.rest === '') {
    return fill(context, 'edit', target);
  }
  return postOutcome(await context.post(replacement(target)));
}

/** `/delete <label> [reason]` in a room window: redacts the message; null elsewhere. */
export async function matrixDelete(
  args: string,
  context: CommandContext,
): Promise<CommandOutcome | null> {
  const target = liveTarget(args, context, 'delete');
  if (!isTarget(target)) {
    return target;
  }
  const { userId, room, roomId, eventId, label, rest } = target;
  const session = matrixMediaSession(context.state, target.accountKey);
  if (session === null) {
    return fail(t('commands.room.unavailable'));
  }
  if (target.entry.event.sender !== userId && !canRedactOthers(room.state, userId)) {
    return fail(t('commands.matrix.delete_denied', { label }));
  }
  const options = { roomId, eventId, txnId: newTxnId(), ...(rest === '' ? {} : { reason: rest }) };
  const done = await redactEvent(session, options);
  if (!done.ok) {
    return fail(describeRoomFailure('delete', done.error));
  }
  context.print(t('commands.matrix.deleted', { label }));
  return OK;
}
