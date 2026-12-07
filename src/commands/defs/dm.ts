/**
 * `/dm @user@host message [--lang <code>]` (alias `/msg`; decision 6, AGENTS.md "`/dm
 * @someone@example.com hey`"): say one line to somebody privately without
 * leaving the window you are in. The first word has to look like a handle —
 * `@user@host`, `user@host`, or `@user` for the acting instance's own people —
 * and everything after it is the message; anything else echoes the usage. The
 * active account signs the post (decision 8), sent as a mention of that handle
 * at `direct` visibility, and the fresh uuid is the idempotency key, so a
 * retried send stays one message. Success echoes the IRC `/msg` line,
 * `-> *@user@host* <text>`, and when a `dm` window for that handle is already
 * open the status the instance answered with joins its scrollback too, so the
 * writer sees their own words where the conversation lives. A failed create
 * comes back as what {@link describeApiError} says of it. `--lang`, around the
 * message, names its language (WFE-467).
 */

import { type NewStatus, createStatus } from '../../api/endpoints/statusWrite';
import { describeApiError } from '../../api/errors';
import type { CreatedStatus } from '../../api/schemas/scheduledStatus';
import { t } from '../../i18n/translate';
import { type Result, err, ok } from '../../lib/result';
import { publishedAction } from '../../state/catchUpSignal';
import { draftToNewStatus } from '../../state/draft';
import { statusesAction } from '../../state/pageActions';
import { withPostLanguage } from '../../state/postLanguage';
import { sessionFor } from '../../state/selectors';
import type { WindowState } from '../../windows/model';
import { NOT_LOGGED_IN, OK, fail } from '../outcome';
import { LANG_FLAG, splitLanguage } from '../postLanguageFlag';
import type { CommandContext, CommandDefinition, CommandOutcome } from '../types';
import { splitFirstWord } from '../words';

/** The refusal of argument text that was not a handle and a message. */
function usageError(): string {
  return t('commands.defs.dm.usage_error', { usage: t('commands.defs.dm.usage') });
}

/** A handle word: `@user@host`, `user@host`, or `@user` for the local instance. */
const HANDLE = /^@[\w.~-]+(?:@[\w.~-]+)?$|^[\w.~-]+@[\w.~-]+$/u;

/**
 * The handle word and the message word: {@link args} trimmed and split at its
 * first whitespace, null when there is no second word to send or the first does
 * not look like a handle. A trimmed string ends in a non-space, so a gap always
 * leaves a non-empty message; a line with no gap — a bare handle, or nothing —
 * is the same refusal.
 */
function splitHandleAndText(args: string): readonly [word: string, text: string] | null {
  const [word, text] = splitFirstWord(args);
  return text !== '' && HANDLE.test(word) ? [word, text] : null;
}

/** The form the message mentions: always `@user@host`; dm windows drop the `@`. */
function mentionOf(word: string): string {
  return word.startsWith('@') ? word : `@${word}`;
}

/** {@link word} without its leading `@`: the form /query keys a dm window by. */
function bareHandle(word: string): string {
  return word.startsWith('@') ? word.slice(1) : word;
}

/**
 * The open `dm` window whose target is {@link mention} (any case, with or
 * without the leading `@` — /query keys its windows without one); null when
 * none is.
 */
function dmWindow(context: CommandContext, mention: string): WindowState | null {
  const wanted = bareHandle(mention).toLowerCase();
  return (
    context.windows.windows.find(
      (win) =>
        win.ref.kind === 'dm' &&
        win.ref.target !== null &&
        bareHandle(win.ref.target).toLowerCase() === wanted,
    ) ?? null
  );
}

/**
 * Hand {@link created}'s post to the open dm window for {@link mention}, when
 * there is one, and report it (decision 21); a scheduled answer is no post yet.
 */
function landPost(context: CommandContext, mention: string, created: CreatedStatus): void {
  if (created.kind !== 'posted') {
    return;
  }
  const window = dmWindow(context, mention);
  if (window !== null) {
    context.dispatch(statusesAction(window.id, [created.status], 'newer'));
  }
  context.dispatch(publishedAction(context.state.activeAccountKey));
}

/** What to send: to whom, the words, and the language `--lang` asked for. */
type Message = {
  readonly word: string;
  readonly text: string;
  readonly language: string | undefined;
};

/** The message {@link args} holds, `--lang` read from either side of it, or the refusal. */
function readMessage(args: string): Result<Message, string> {
  const outer = splitLanguage(args);
  if (!outer.ok) {
    return outer;
  }
  const parts = splitHandleAndText(outer.value.rest);
  if (parts === null) {
    return err(usageError());
  }
  const [word, said] = parts;
  const inner = splitLanguage(said);
  if (!inner.ok) {
    return inner;
  }
  const { rest: text, language = outer.value.language } = inner.value;
  return text === '' ? err(usageError()) : ok({ word, text, language });
}

/** The create payload mentioning {@link mention} privately with {@link message}. */
function payloadOf(context: CommandContext, mention: string, message: Message): NewStatus {
  const { text, language } = message;
  const draft = {
    text: `${mention} ${text}`,
    ...(language === undefined ? {} : { language }),
  };
  return draftToNewStatus(
    withPostLanguage(context.state, context.state.activeAccountKey, draft),
    'direct',
  );
}

/** Send one direct mention as the active account, echo it, report failures. */
async function handle(args: string, context: CommandContext): Promise<CommandOutcome> {
  const message = readMessage(args);
  if (!message.ok) {
    return fail(message.error);
  }
  const mention = mentionOf(message.value.word);
  const session = sessionFor(context.state, context.state.activeAccountKey);
  if (session === null) {
    return NOT_LOGGED_IN;
  }
  const created = await createStatus(
    session,
    payloadOf(context, mention, message.value),
    crypto.randomUUID(),
  );
  if (!created.ok) {
    return fail(describeApiError(created.error));
  }
  context.print(`-> *${mention}* ${message.value.text}`);
  landPost(context, mention, created.value);
  return OK;
}

/** The `/dm` (alias `/msg`) definition. */
export const command: CommandDefinition = {
  name: 'dm',
  aliases: ['msg'],
  get usage(): string {
    return t('commands.defs.dm.usage');
  },
  get summary(): string {
    return t('commands.defs.dm.summary');
  },
  run: handle,
  flags: [LANG_FLAG],
};
