/**
 * Tests for /default where it succeeds: its definition, printing the choice
 * and what stands in for it, saving one, whose account it acts for (the
 * posting one, or `/as`'s) and the server without a settings store.
 */
import { describe, expect, it } from 'vitest';

import { command as as } from './as';
import { command } from './default';
import { MASTODON_CAPABILITIES, WIRED_CAPABILITIES } from '../../capabilities/testCapabilities';
import { accountWindowOpen } from '../../state/accountWindow';
import { BOB, LAIN } from '../../test/bookmarkDesk';
import { defaultContext, serveShared, signedInAs } from '../../test/defaultTimeline';

describe('/default', () => {
  it('declares its name, grammar and summary, with no flag, key or post', () => {
    expect(command.name).toBe('default');
    expect(command.usage).toBe('/default [home|local|federated|connected|trending]');
    expect(command.summary).toBe('Show or choose the timeline this account starts on');

    expect(command.requires).toBeUndefined();
    expect(command.bindings).toBeUndefined();
  });

  it('prints the chosen timeline', async () => {
    serveShared(200, { default_timeline: 'connected' });
    const context = defaultContext(signedInAs(WIRED_CAPABILITIES), [command]);

    await expect(command.run('', context)).resolves.toStrictEqual({ ok: true });

    expect(context.print).toHaveBeenCalledExactlyOnceWith('This account starts on connected.');
  });

  it('prints home when nothing was chosen', async () => {
    serveShared(200, {});
    const context = defaultContext(signedInAs(WIRED_CAPABILITIES), [command]);

    await command.run('', context);

    expect(context.print).toHaveBeenCalledExactlyOnceWith('This account starts on home.');
  });

  it('says when the chosen timeline falls back to home', async () => {
    serveShared(200, { default_timeline: 'connected' });
    const off = { type: 'connectedConsent', accountKey: LAIN.key, consent: 'off' } as const;
    const context = defaultContext(signedInAs(WIRED_CAPABILITIES, [off]), [command]);

    await command.run('', context);

    expect(context.print).toHaveBeenCalledTimes(2);
    expect(context.print).toHaveBeenNthCalledWith(1, 'This account starts on home.');
    expect(context.print).toHaveBeenNthCalledWith(
      2,
      'connected is chosen but not available here, so home is used.',
    );
  });

  it('saves a choice to the shared store', async () => {
    const seen = serveShared(200, { default_timeline: 'local' });
    const context = defaultContext(signedInAs(WIRED_CAPABILITIES), [command]);

    await expect(command.run(' Local ', context)).resolves.toStrictEqual({ ok: true });

    expect(context.print).toHaveBeenCalledExactlyOnceWith('This account will start on local.');
    await expect(seen[0]?.text()).resolves.toBe('{"default_timeline":"local"}');
  });

  it('keeps the choice locally on a server without a settings store', async () => {
    const context = defaultContext(signedInAs(MASTODON_CAPABILITIES), [command]);

    await command.run('federated', context);
    await command.run('', context);

    expect(context.print).toHaveBeenLastCalledWith('This account starts on federated.');
  });

  it('acts for whoever the focused window posts as', async () => {
    const open = {
      type: 'windows',
      action: accountWindowOpen('connected', BOB, LAIN.key),
    } as const;
    const context = defaultContext(signedInAs(MASTODON_CAPABILITIES, [open]), [command]);

    await command.run('local', context);

    await expect(command.runAs?.(BOB, '', context)).resolves.toStrictEqual({ ok: true });

    expect(context.print).toHaveBeenLastCalledWith('This account starts on local.');
  });

  it('acts for another account through /as', async () => {
    const context = defaultContext(signedInAs(MASTODON_CAPABILITIES), [command, as]);

    await expect(as.run('bob /default local', context)).resolves.toStrictEqual({ ok: true });

    await command.run('', context);

    expect(context.print).toHaveBeenLastCalledWith('This account starts on home.');

    await as.run('bob /default', context);

    expect(context.print).toHaveBeenLastCalledWith('This account starts on local.');
  });
});
