/**
 * Tests for /connected and the consent: refused for an account whose consent
 * is `off`, and `/as` run for another account even where the command is hidden
 * from the active one.
 */
import { describe, expect, it, vi } from 'vitest';

import { command as as } from './as';
import { command } from './connected';
import { WIRED_CAPABILITIES } from '../../capabilities/testCapabilities';
import { type AppState, initialAppState } from '../../state/appState';
import { type AppAction, appReducer } from '../../state/reducer';
import { accountOn, signedInOn } from '../../test/backendSessions';
import { fakeCommandContext } from '../../test/commandContext';
import { availableCommands } from '../available';
import { buildRegistry } from '../registry';
import type { CommandContext, Registry } from '../types';

const LAIN = accountOn('https://wired.example', 'lain');
const OTHER = accountOn(LAIN.origin, 'other');

const OFF = 'Connected is off for this account. Turn it on with /discover consent connected.';

/** lain active and `other` signed in, the consent of {@link off} read as `off`. */
function stateWithOff(off: typeof LAIN): AppState {
  const actions: readonly AppAction[] = [
    ...signedInOn(LAIN, WIRED_CAPABILITIES),
    { type: 'accounts', accounts: [LAIN, OTHER], activeKey: LAIN.key },
    { type: 'connectedConsent', accountKey: off.key, consent: 'off' },
  ];
  return actions.reduce(appReducer, initialAppState());
}

/** The two commands, narrowed as the active account sees them when {@link isHidden}. */
function registryOf(isHidden: boolean): Registry {
  const built = buildRegistry([command, as]);
  if (!built.ok) {
    throw new Error(built.error);
  }
  const capabilities = { ...WIRED_CAPABILITIES, features: new Set<never>() };
  return isHidden ? availableCommands(built.value, { signedIn: true, capabilities }) : built.value;
}

/** A context over {@link state} and {@link registry} whose stores know both accounts. */
function contextOver(state: AppState, registry: Registry): CommandContext {
  const context = fakeCommandContext({
    state,
    windows: state.windows,
    registry,
    dispatchWindows: vi.fn(),
  });
  for (const account of [LAIN, OTHER]) {
    context.stores.accounts.add(account);
  }
  return context;
}

describe('/connected with the consent off', () => {
  it('is refused through /as for an account that turned it off', async () => {
    const context = contextOver(stateWithOff(OTHER), registryOf(false));

    await expect(as.run('other /connected', context)).resolves.toStrictEqual({
      ok: false,
      message: OFF,
    });

    expect(context.dispatchWindows).not.toHaveBeenCalled();
  });

  it('opens through /as, without posting, while hidden from the active account', async () => {
    const context = contextOver(stateWithOff(LAIN), registryOf(true));

    await expect(as.run('other /connected', context)).resolves.toStrictEqual({ ok: true });

    expect(context.dispatchWindows).toHaveBeenCalledExactlyOnceWith({
      type: 'open',
      ref: { kind: 'connected', accountKey: OTHER.key, target: null },
      title: 'connected/other',
    });
  });
});
