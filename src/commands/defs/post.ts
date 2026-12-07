/**
 * `/post [--at <time>] [--lang <code>] <text>` (decisions 6 and 25): post
 * through the focused window, as typing the text there would; with `--at`
 * schedule it for that time instead, and with `--lang` name its language
 * (WFE-467). The window's kind decides what posting means, so a thread
 * schedules a reply and a composer takes the text, time and language into its
 * fields.
 */

import { t } from '../../i18n/translate';
import { AT_FLAG } from '../atFlag';
import { fail, postOutcome } from '../outcome';
import { splitPostFlags } from '../postFlags';
import { LANG_FLAG } from '../postLanguageFlag';
import type { CommandContext, CommandDefinition, CommandOutcome } from '../types';

/** Read the flags, then post what is left. */
async function handle(args: string, context: CommandContext): Promise<CommandOutcome> {
  const flags = splitPostFlags(args, context);
  if (!flags.ok) {
    return fail(flags.error);
  }
  const { rest: text, at, language } = flags.value;
  if (text === '' && context.attachments.pending.length === 0) {
    return fail(t('commands.defs.post.usage_error', { usage: t('commands.defs.post.usage') }));
  }
  const draft = {
    text,
    ...(at === null ? {} : { scheduledAt: at }),
    ...(language === undefined ? {} : { language }),
  };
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
  flags: [AT_FLAG, LANG_FLAG],
};
