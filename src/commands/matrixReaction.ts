/**
 * `/react` and `/unreact` in a Matrix room window (WFE-386, decision 6): the
 * first word names a message by its short label (`a3`), the one word after it
 * is the emoji, sent exactly as typed as the `key` of an `m.reaction`.
 * `/react` sends it, once per key: a reaction the reader already has is not
 * sent again. `/unreact` redacts the reader's own reaction event. The
 * counting of the timeline (src/state/matrixReactions) says which reactions
 * are the reader's. An encrypted room is refused, as sending text is.
 */

import { OK, fail } from './outcome';
import { type RoomTarget, resolveRoomTarget } from './roomTarget';
import type { CommandContext, CommandOutcome } from './types';
import { splitFirstWord } from './words';
import { describeApiError } from '../api/errors';
import { toggleReaction } from '../api/matrix/reactions';
import { t } from '../i18n/translate';
import { type Result, err, ok } from '../lib/result';
import { ownReactionId, reactionsByEvent } from '../state/matrixReactions';
import { isEncrypted } from '../state/matrixRoomInfo';
import { activeBuffer } from '../state/selectors';
import { idForLabel } from '../windows/labels';

/** Which of the two commands is running. */
type Kind = 'react' | 'unreact';

/** The message and emoji of one command line, and the label as printed. */
type Parsed = { readonly eventId: string; readonly key: string; readonly label: string };

/** The label and the single emoji of {@link args}, or why they name nothing. */
function parse(args: string, context: CommandContext, kind: Kind): Result<Parsed, string> {
  const [word, key] = splitFirstWord(args);
  if (key === '' || /\s/u.test(key)) {
    return err(t('commands.usage', { usage: `/${kind} <label> <emoji>` }));
  }
  const eventId = idForLabel(activeBuffer(context.state).labels, word);
  if (eventId === undefined) {
    return err(t('commands.no_post_here', { label: word }));
  }
  return ok({ eventId, key, label: `[${word.toLowerCase()}]` });
}

/** Sends or takes back the reaction of {@link parsed} in {@link target}'s room; the error to show, or null. */
async function apply(kind: Kind, target: RoomTarget, parsed: Parsed): Promise<string | null> {
  const { eventId, key, label } = parsed;
  const reactions = reactionsByEvent(target.room.timeline, target.userId).get(eventId);
  const own = ownReactionId(reactions, key);
  if (kind === 'react' && own !== null) {
    return null;
  }
  if (kind === 'unreact' && own === null) {
    return t('commands.reaction_matrix_none', { emoji: key, label });
  }
  const { roomId, session } = target;
  const done = await toggleReaction(session, { roomId, eventId, key, ownReactionId: own });
  return done.ok ? null : describeApiError(done.error);
}

/** Run `/react` or `/unreact` over {@link args} in the focused room window. */
export async function runMatrixReaction(
  args: string,
  context: CommandContext,
  kind: Kind,
): Promise<CommandOutcome> {
  const target = resolveRoomTarget(context);
  if (!target.ok) {
    return fail(target.error);
  }
  const parsed = parse(args, context, kind);
  if (!parsed.ok) {
    return fail(parsed.error);
  }
  if (isEncrypted(target.value.room.state)) {
    return fail(t('matrix.send_encryption_not_ready'));
  }
  const error = await apply(kind, target.value, parsed.value);
  if (error !== null) {
    return fail(error);
  }
  const { key, label } = parsed.value;
  context.print(t('commands.reaction_done', { emoji: key, kind, label }));
  return OK;
}
