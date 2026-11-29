/**
 * `/topic [text]` (WFE-373, decision 6): in the Matrix room of the focused
 * window, with text set the room's topic (`m.room.topic`), without print the
 * current one. Setting is checked against the power levels first, so a user
 * who may not sends nothing; the server still decides. It exists only for an
 * account whose instance has the `matrix` capability.
 */

import { setRoomState } from '../../api/matrix/state';
import { t } from '../../i18n/translate';
import { topic } from '../../state/matrixRoomInfo';
import { sendRefusal } from '../../state/matrixRoomPower';
import { OK, fail } from '../outcome';
import { describeRefusal, describeRoomFailure } from '../roomRefusal';
import { type RoomTarget, resolveRoomTarget } from '../roomTarget';
import type { CommandContext, CommandDefinition, CommandOutcome } from '../types';

/** The state event type that holds a room's topic. */
const TOPIC_EVENT = 'm.room.topic';

/** Print the topic of {@link target}'s room, or that it has none. */
function show(target: RoomTarget, context: CommandContext): CommandOutcome {
  const current = topic(target.room.state);
  context.print(
    current === null
      ? t('commands.room.topic_none')
      : t('commands.room.topic_is', { topic: current }),
  );
  return OK;
}

/** Set the topic of {@link target}'s room to {@link text}, unless the power levels say the user may not. */
async function change(
  target: RoomTarget,
  text: string,
  context: CommandContext,
): Promise<CommandOutcome> {
  const { room, roomId, session, userId } = target;
  const refusal = sendRefusal(room.state, userId, { eventType: TOPIC_EVENT, isState: true });
  if (refusal !== null) {
    return fail(describeRefusal('topic', refusal, ''));
  }
  const answer = await setRoomState(session, {
    roomId,
    type: TOPIC_EVENT,
    stateKey: '',
    content: { topic: text },
  });
  if (!answer.ok) {
    return fail(describeRoomFailure('topic', answer.error));
  }
  context.print(t('commands.defs.topic.done'));
  return OK;
}

/** Resolve the focused room, then show or set its topic. */
async function handle(args: string, context: CommandContext): Promise<CommandOutcome> {
  const target = resolveRoomTarget(context);
  if (!target.ok) {
    return fail(target.error);
  }
  const text = args.trim();
  return text === '' ? show(target.value, context) : await change(target.value, text, context);
}

/** The `/topic` definition. */
export const command: CommandDefinition = {
  name: 'topic',
  get usage(): string {
    return t('commands.defs.topic.usage');
  },
  get summary(): string {
    return t('commands.defs.topic.summary');
  },
  requires: 'matrix',
  run: handle,
};
