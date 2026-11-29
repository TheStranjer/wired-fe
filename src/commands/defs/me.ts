/**
 * `/me <text>` (decision 6, WFE-371): send an action message (`m.emote`, "lain
 * waves") to the Matrix room of the active window. It exists only for an
 * account whose instance has the `matrix` capability (`requires`, decision 5),
 * and only a room window takes it: anywhere else it says so rather than post
 * the text as an ordinary message. The draft goes to
 * {@link CommandContext.post}: the room window's kind sends it, and an error
 * string from it comes back as the command's failure.
 */

import { t } from '../../i18n/translate';
import { activeWindow } from '../../windows/model';
import { fail, postOutcome } from '../outcome';
import type { CommandContext, CommandDefinition, CommandOutcome } from '../types';

/** Send {@link args} as an action into the active room window. */
async function handle(args: string, context: CommandContext): Promise<CommandOutcome> {
  if (activeWindow(context.windows).ref.kind !== 'room') {
    return fail(t('commands.defs.me.room_only'));
  }
  const text = args.trim();
  if (text === '') {
    return fail(t('commands.defs.me.usage_error', { usage: t('commands.defs.me.usage') }));
  }
  return postOutcome(await context.post({ text, emote: true }));
}

/** The `/me` definition. */
export const command: CommandDefinition = {
  name: 'me',
  get usage(): string {
    return t('commands.defs.me.usage');
  },
  get summary(): string {
    return t('commands.defs.me.summary');
  },
  requires: 'matrix',
  run: handle,
};
