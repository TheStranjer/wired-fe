/**
 * Tests for `/place [go [@account]]` (decisions 6 and 22): what it asks of the
 * shell, and when it refuses.
 */
import { describe, expect, it, vi } from 'vitest';

import { command } from './place';
import type { FeatureFlag } from '../../capabilities/capabilities';
import { capabilitiesOn } from '../../capabilities/testCapabilities';
import { initialAppState } from '../../state/appState';
import { type AppAction, appReducer } from '../../state/reducer';
import { accountOn, signedInOn } from '../../test/backendSessions';
import { fakeCommandContext } from '../../test/commandContext';
import type { CommandContext } from '../types';

const WIRED = accountOn('https://wired.example', 'lain@wired.example');
const PLEROMA = accountOn('https://pleroma.example', 'alice@pleroma.example');
const WINDOW = initialAppState().windows.activeId;

/** The profile action of `account`'s instance carrying `flags`. */
function profile(origin: string, flags: readonly FeatureFlag[]): AppAction {
  const capabilities = capabilitiesOn('wired', flags);
  return { type: 'profile', profile: { origin, title: 'Test', capabilities } };
}

/** Both accounts signed in, `activeKey` active; only the Wired one keeps a home marker. */
function both(activeKey: string): readonly AppAction[] {
  return [
    { type: 'accounts', accounts: [WIRED, PLEROMA], activeKey },
    profile(WIRED.origin, ['homeMarker']),
    profile(PLEROMA.origin, []),
  ];
}

/** Run `/place args` after `actions`. */
async function run(args: string, actions: readonly AppAction[]) {
  const dispatch = vi.fn<CommandContext['dispatch']>();
  const state = actions.reduce(appReducer, initialAppState());
  const context = fakeCommandContext({ state, windows: state.windows, dispatch });
  const outcome = await command.run(args, context);
  return { outcome, dispatch };
}

/** The request action asking `request`. */
function asking(request: Record<string, string>) {
  return { type: 'placeRequest', request: { windowId: WINDOW, ...request } };
}

const SIGNED_IN = signedInOn(WIRED, capabilitiesOn('wired', ['homeMarker']));
const WITHOUT = signedInOn(PLEROMA, capabilitiesOn('pleroma', []));
const REFUSAL =
  "@alice@pleroma.example's server (Pleroma) can't keep your place in the home timeline";

describe('/place', () => {
  it('names itself and its forms', () => {
    expect(command.usage).toBe('/place [go [@account]]');
    expect(command.summary).toBe('Check for a newer reading place, or go to it');
  });

  it.each([
    ['', { kind: 'check' }],
    ['go', { kind: 'go', accountKey: WIRED.key }],
    ['GO @lain@wired.example', { kind: 'go', accountKey: WIRED.key }],
  ])('asks the shell for `%s`', async (args, request) => {
    const { outcome, dispatch } = await run(args, SIGNED_IN);

    expect(outcome).toStrictEqual({ ok: true });
    expect(dispatch).toHaveBeenCalledExactlyOnceWith(asking(request));
  });

  it('checks while any account keeps a home marker', async () => {
    const { dispatch } = await run('', both(PLEROMA.key));

    expect(dispatch).toHaveBeenCalledExactlyOnceWith(asking({ kind: 'check' }));
  });

  it('goes to a named account’s place whatever the active one keeps', async () => {
    const { dispatch } = await run('go @lain@wired.example', both(PLEROMA.key));

    expect(dispatch).toHaveBeenCalledExactlyOnceWith(asking({ kind: 'go', accountKey: WIRED.key }));
  });

  it.each([
    ['', WITHOUT, REFUSAL],
    ['go', WITHOUT, REFUSAL],
    ['', [], 'Not logged in. Type /connect'],
    ['go', [], 'Not logged in. Type /connect'],
    ['now', SIGNED_IN, 'Usage: /place [go [@account]]'],
    ['go a b', SIGNED_IN, 'Usage: /place [go [@account]]'],
  ])('refuses `%s`', async (args, actions, message) => {
    const { outcome, dispatch } = await run(args, actions);

    expect(outcome).toStrictEqual({ ok: false, message });
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('refuses an account nobody is signed in as', async () => {
    const { outcome } = await run('go @nobody', SIGNED_IN);

    expect(outcome).toStrictEqual({
      ok: false,
      message:
        "You aren't signed in as @nobody. Signed in: @lain@wired.example. Type /connect to add an account.",
    });
  });
});
