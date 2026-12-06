/**
 * Tests for what `/recipients` refuses (WFE-478): an acct the reply has no
 * recipient for, a bad line, a window that is no reply composer, a reply
 * with nobody to choose from and a server without explicit addressing — each
 * with its own words, and nothing dispatched.
 */
import { describe, expect, it } from 'vitest';

import { command } from './recipients';
import { capabilitiesOn } from '../../capabilities/testCapabilities';
import { fakeCommandContext } from '../../test/commandContext';
import { status } from '../../test/fixtures';
import {
  RECIPIENT_POST,
  REPLIER,
  dispatched,
  replyComposerContext,
  withDraft,
} from '../../test/replyRecipients';
import type { CommandContext } from '../types';

/** What a server without explicit addressing is told. */
const UNSUPPORTED = 'This server can only address a reply through the @mentions in its text';

/** What a window that is no reply composer is told. */
const NO_COMPOSER = 'Focus a reply composer first (/reply)';

/** What a reply with nobody to choose from is told. */
const NO_RECIPIENTS = 'This reply has no recipients to choose from';

/** A session on a server that does or does not list recipients, with a reply composer to {@link post} focused. */
function replying(listed = true, post = RECIPIENT_POST): CommandContext {
  const capabilities = capabilitiesOn('wired', listed ? ['explicitAddressing'] : []);
  return replyComposerContext(capabilities, post);
}

/** The refusal {@link args} meets, or null when it ran. */
async function refusal(args: string, context: CommandContext): Promise<string | null> {
  const outcome = await command.run(args, context);
  return outcome.ok ? null : outcome.message;
}

describe('/recipients refusals', () => {
  it('refuses an acct the reply has no recipient for', async () => {
    const context = replying();

    await expect(refusal('rm carol', context)).resolves.toBe('No recipient carol in this reply');

    expect(dispatched(context)).toStrictEqual([]);
  });

  it.each(['list now', 'rm', 'add a b', 'ban alice', 'rm alice bob'])(
    'refuses `%s` with the usage',
    async (args) => {
      await expect(refusal(args, replying())).resolves.toBe(`Usage: ${command.usage}`);
    },
  );

  it('refuses outside a composer', async () => {
    await expect(refusal('', fakeCommandContext())).resolves.toBe(NO_COMPOSER);
  });

  it('refuses in a composer that answers nothing', async () => {
    const bare = withDraft(replying(), () => ({ text: '', spoiler: '', visibility: 'public' }));

    await expect(refusal('', bare)).resolves.toBe(NO_COMPOSER);
  });

  it('refuses where the server can only address through the text', async () => {
    const context = replying(false);

    await expect(refusal('', context)).resolves.toBe(UNSUPPORTED);
    await expect(refusal('rm bob', context)).resolves.toBe(UNSUPPORTED);

    expect(dispatched(context)).toStrictEqual([]);
  });

  it('refuses a reply saved without recipients', async () => {
    const saved = withDraft(replying(), (fields) => ({ ...fields, recipients: undefined }));

    await expect(refusal('', saved)).resolves.toBe(NO_RECIPIENTS);
  });

  it('refuses a reply with nobody to choose from', async () => {
    const own = status('7', { account: { ...status('x').account, acct: REPLIER.handle } });

    await expect(refusal('', replying(true, own))).resolves.toBe(NO_RECIPIENTS);
  });
});
