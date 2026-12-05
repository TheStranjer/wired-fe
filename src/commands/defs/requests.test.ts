/**
 * Tests for /requests: it opens the follow requests window of the active
 * account, or of the account `/as` names, placed as `--in` says, and is bound
 * to `Ctrl+B R`.
 */
import { describe, expect, it } from 'vitest';

import { command as postAs } from './as';
import { command as requests } from './requests';
import { fakeCommandContext } from '../../test/commandContext';
import { ALICE, LAIN, requestContext } from '../../test/followRequests';

/** The open ask for {@link accountKey}'s window titled {@link title}. */
function opening(accountKey: string, title: string): unknown {
  return { type: 'open', ref: { kind: 'requests', accountKey, target: null }, title };
}

describe('/requests', () => {
  it('opens the active account’s window', async () => {
    const context = requestContext();

    await expect(requests.run('', context)).resolves.toStrictEqual({ ok: true });

    expect(context.dispatchWindows).toHaveBeenCalledWith(opening(LAIN.key, 'requests'));
  });

  it('opens the window of the account /as names, placed as --in says', async () => {
    const context = requestContext();

    await expect(postAs.run('2 /requests --in float', context)).resolves.toStrictEqual({
      ok: true,
    });

    expect(context.dispatch).toHaveBeenCalledWith({
      type: 'openPlaced',
      action: opening(ALICE.key, 'requests/alice'),
      placement: 'float',
    });
  });

  it('refuses with nobody signed in', async () => {
    await expect(requests.run('', fakeCommandContext())).resolves.toStrictEqual({
      ok: false,
      message: 'Not logged in. Type /connect',
    });
  });

  it('is bound to Ctrl+B R, and says what it does', () => {
    expect(requests.bindings?.map((binding) => `${binding.mode} ${binding.chord}`)).toStrictEqual([
      'insert Ctrl+b Shift+r',
      'navigation Ctrl+b Shift+r',
    ]);
    expect([requests.usage, requests.summary]).toStrictEqual([
      '/requests [--in <placement>]',
      'Open your pending follow requests',
    ]);
  });
});
