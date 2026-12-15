/**
 * Tests for /default where it refuses: a timeline the account cannot show and
 * a word that is none (both without a request), a server failure, nobody
 * signed in and a server whose capabilities are not read yet.
 */
import { describe, expect, it } from 'vitest';

import { command } from './default';
import { WIRED_CAPABILITIES } from '../../capabilities/testCapabilities';
import { initialAppState } from '../../state/appState';
import { LAIN, signedInBoth } from '../../test/bookmarkDesk';
import { defaultContext, serveShared, signedInAs } from '../../test/defaultTimeline';

const USAGE = '/default [home|local|federated|connected|trending]';

const FAILED = "Couldn't read or save the default timeline:";

describe('/default refusals', () => {
  it('refuses a timeline the account cannot show, without a request', async () => {
    const seen = serveShared(200, {});
    const off = { type: 'connectedConsent', accountKey: LAIN.key, consent: 'off' } as const;
    const context = defaultContext(signedInAs(WIRED_CAPABILITIES, [off]), [command]);

    await expect(command.run('connected', context)).resolves.toStrictEqual({
      ok: false,
      message: "connected isn't available for this account.",
    });

    expect(seen).toStrictEqual([]);
    expect(context.print).not.toHaveBeenCalled();
  });

  it('answers an unknown word with the usage', async () => {
    const context = defaultContext(signedInAs(WIRED_CAPABILITIES), [command]);

    await expect(command.run('bubble', context)).resolves.toStrictEqual({
      ok: false,
      message: USAGE,
    });
  });

  it.each(['', 'local'])('says why the server failed /default %s', async (args) => {
    serveShared(403, { error: 'Insufficient permissions' });
    const context = defaultContext(signedInAs(WIRED_CAPABILITIES), [command]);

    await expect(command.run(args, context)).resolves.toStrictEqual({
      ok: false,
      message: `${FAILED} this login may not use the settings store. Log in again to grant access`,
    });

    expect(context.print).not.toHaveBeenCalled();
  });

  it('refuses with nobody signed in', async () => {
    const context = defaultContext(initialAppState(), [command]);

    await expect(command.run('', context)).resolves.toStrictEqual({
      ok: false,
      message: 'Not logged in. Type /connect',
    });
  });

  it('refuses before the server’s capabilities are read', async () => {
    const context = defaultContext(signedInBoth(), [command]);

    await expect(command.run('local', context)).resolves.toStrictEqual({
      ok: false,
      message: "This account's server hasn't answered yet. Try again in a moment.",
    });
  });
});
