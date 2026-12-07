/**
 * `/recipients [list | rm <acct> | add <acct>]` (alias `/to`; decision 6,
 * WFE-478): who the focused reply composer's post is addressed to, where the
 * account's server takes an explicit list (`explicitAddressing`). Bare, it
 * opens the list of recipients, a checkbox each; `list` prints them, ticked
 * or not; `rm` and `add` leave one out or put it back, by its acct (the local
 * part will do when it is unambiguous). Every recipient can be left out, the
 * author included. It acts on the focused composer only, and only on a reply:
 * anywhere else, and on a server that addresses a reply through the @mentions
 * in its text, it is refused — and the alert says so. The "To:" line of the
 * composer, `Shift+t` in navigation mode and `Ctrl+B T` run it.
 */

import { t } from '../../i18n/translate';
import { type Result, err, ok } from '../../lib/result';
import { wordsOf } from '../../lib/words';
import { composerFields } from '../../state/composerActions';
import type { Recipients } from '../../state/recipients';
import { findRecipient, isAddressed, setAddressed } from '../../state/recipientToggle';
import { sessionHasFeature } from '../../state/selectors';
import { activeWindow } from '../../windows/model';
import { recipientsChoices } from '../editingChoices';
import { OK, fail, syncRun } from '../outcome';
import { tmuxBindings } from '../tmuxBindings';
import type { CommandContext, CommandDefinition, CommandOutcome } from '../types';

/** The composer a command acts on and what it can choose from. */
type Target = { readonly windowId: string; readonly recipients: Recipients };

/** The refusal of a bad argument line, which says the grammar. */
function usageError(): CommandOutcome {
  return fail(t('commands.usage', { usage: t('commands.defs.recipients.usage') }));
}

/**
 * The reply composer the focused window is, with its recipients; why not when
 * it is no reply composer, when its account's server takes no recipient list,
 * or when the reply has nobody to choose from.
 */
function targetOf(context: CommandContext): Result<Target, string> {
  const win = activeWindow(context.windows);
  const { inReplyTo, recipients } = composerFields(context.state, win.id);
  if (win.ref.kind !== 'composer' || inReplyTo === undefined) {
    return err(t('commands.defs.recipients.no_composer'));
  }
  if (!sessionHasFeature(context.state, win.ref.accountKey, 'explicitAddressing')) {
    return err(t('commands.defs.recipients.unsupported'));
  }
  if (recipients === undefined || recipients.all.length === 0) {
    return err(t('commands.defs.recipients.no_recipients'));
  }
  return ok({ windowId: win.id, recipients });
}

/** Print every recipient of {@link target}, ticked or not. */
function list(target: Target, context: CommandContext): CommandOutcome {
  for (const acct of target.recipients.all) {
    const mark = isAddressed(target.recipients, acct) ? '[x]' : '[ ]';
    context.print(t('commands.defs.recipients.line', { mark, acct: `@${acct}` }));
  }
  return OK;
}

/** Address {@link word}'s recipient of {@link target} ({@link on}) or leave it out. */
function change(
  target: Target,
  request: { readonly word: string; readonly on: boolean },
  context: CommandContext,
): CommandOutcome {
  const { word, on } = request;
  const acct = findRecipient(target.recipients, word);
  if (acct === null) {
    return fail(t('commands.defs.recipients.unknown', { acct: word }));
  }
  const recipients = setAddressed(target.recipients, acct, on);
  context.dispatch({ type: 'composerEdit', windowId: target.windowId, patch: { recipients } });
  const named = { acct: `@${acct}` };
  context.print(
    on ? t('commands.defs.recipients.added', named) : t('commands.defs.recipients.removed', named),
  );
  return OK;
}

/** What the arguments ask for. */
type Request =
  | { readonly kind: 'open' }
  | { readonly kind: 'list' }
  | { readonly kind: 'change'; readonly word: string; readonly on: boolean };

/** The subcommands that change one recipient, and whether each addresses it. */
const CHANGES: ReadonlyMap<string, boolean> = new Map([
  ['add', true],
  ['rm', false],
  ['remove', false],
]);

/** The words {@link words} ask for; null for any other. */
function parse(words: readonly string[]): Request | null {
  const [sub, word, ...extra] = words;
  if (sub === undefined) {
    return { kind: 'open' };
  }
  if (sub === 'list') {
    return word === undefined ? { kind: 'list' } : null;
  }
  const on = CHANGES.get(sub);
  return on !== undefined && word !== undefined && extra.length === 0
    ? { kind: 'change', word, on }
    : null;
}

/** Do {@link request} on {@link target}. */
function carryOut(target: Target, request: Request, context: CommandContext): CommandOutcome {
  switch (request.kind) {
    case 'open':
      context.dispatch({ type: 'recipientList', windowId: target.windowId, open: true });
      return OK;
    case 'list':
      return list(target, context);
    case 'change':
      return change(target, request, context);
  }
}

/** Read the request, find the reply composer it is for, and do it. */
function handle(args: string, context: CommandContext): CommandOutcome {
  const request = parse(wordsOf(args));
  if (request === null) {
    return usageError();
  }
  const target = targetOf(context);
  return target.ok ? carryOut(target.value, request, context) : fail(target.error);
}

/** The `/recipients` (alias `/to`) definition. */
export const command: CommandDefinition = {
  name: 'recipients',
  aliases: ['to'],
  get usage(): string {
    return t('commands.defs.recipients.usage');
  },
  get summary(): string {
    return t('commands.defs.recipients.summary');
  },
  run: syncRun(handle),
  bindings: [...tmuxBindings('Shift+t', ''), { mode: 'navigation', chord: 'Shift+t', args: '' }],
  choices: recipientsChoices,
};
