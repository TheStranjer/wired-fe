/**
 * `/post [--at <time>] <text>` (decisions 6 and 24): post through the
 * focused window, as typing the text there would, and with `--at` schedule it
 * for that time instead. The window's kind decides what posting means, so a
 * thread schedules a reply and a composer takes the text and the time into its
 * fields.
 */

import { t } from '../../i18n/translate';
import { splitAt } from '../atFlag';
import { fail, postOutcome } from '../outcome';
import type { CommandContext, CommandDefinition, CommandOutcome } from '../types';

/** Read the time, then post what is left. */
async function handle(args: string, context: CommandContext): Promise<CommandOutcome> {
  const timed = splitAt(args, context);
  if (!timed.ok) {
    return fail(timed.error);
  }
  const { rest: text, at } = timed.value;
  if (text === '' && context.attachments.pending.length === 0) {
    return fail(t('commands.defs.post.usage_error', { usage: t('commands.defs.post.usage') }));
  }
  const draft = { text, ...(at === null ? {} : { scheduledAt: at }) };
  return postOutcome(await context.post(draft));
}

/** The `/post` definition. */
export const command: CommandDefinition = {
  name: 'post',
  get usage(): string {
    return t('commands.defs.post.usage');
  },
  get summary(): string {
    return t('commands.defs.post.summary');
  },
  run: handle,
};
