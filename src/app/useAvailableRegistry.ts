/**
 * The command registry as the active account's backend sees it (decision 6,
 * WFE-172): the one full registry narrowed to the commands that backend can
 * do. Everything generated from the registry — /help, tab completion, the
 * keymap, /binds — reads this one, so none of them offers what the server
 * would refuse. An account whose Connected consent is `off` loses the
 * Connected timeline too (decision 28). It is worked out once per account
 * switch, capability or consent change, not per keystroke.
 */

import { useMemo } from 'react';

import { appRegistry } from './registry';
import { withoutFeature } from '../capabilities/capabilities';
import { availableCommands } from '../commands/available';
import type { Registry } from '../commands/types';
import { consentOf } from '../state/connectedConsent';
import { activeAccount, capabilitiesFor } from '../state/selectors';
import { useAppState } from '../state/StateContext';

/** The commands the registry holds when the definitions could not be loaded. */
const NO_COMMANDS: Registry = { commands: [], byName: new Map() };

/** The full registry; none at all when the definitions could not be loaded. */
function loadedRegistry(): Registry {
  const built = appRegistry();
  return built.ok ? built.value : NO_COMMANDS;
}

/** The commands available to the active account, recomputed when its capabilities or consent change. */
export function useAvailableRegistry(): Registry {
  const state = useAppState();
  const signedIn = activeAccount(state) !== null;
  const capabilities = capabilitiesFor(state, state.activeAccountKey);
  const isConnectedOff = consentOf(state, state.activeAccountKey) === 'off';
  return useMemo(() => {
    const usable =
      isConnectedOff && capabilities !== null
        ? withoutFeature(capabilities, 'connectedTimeline')
        : capabilities;
    return availableCommands(loadedRegistry(), { signedIn, capabilities: usable });
  }, [signedIn, capabilities, isConnectedOff]);
}
