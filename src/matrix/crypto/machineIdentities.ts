/**
 * Which accounts get an Olm machine (WFE-364): those signed in with a Matrix
 * identity whose instance still has the `matrix` capability, the same test
 * `matrixSessionFor` applies (../session).
 */
import type { MachineIdentity } from './machineEntry';
import type { AppState } from '../../state/appState';
import { capabilitiesFor } from '../../state/selectors';

/** A machine's identity and the handle its status line names. */
export type HandledIdentity = MachineIdentity & { readonly handle: string };

/** The accounts of {@link state} that run encryption, in store order. */
export function machineIdentities(state: AppState): readonly HandledIdentity[] {
  return state.accounts.flatMap((account) => {
    const matrix = account.matrix ?? null;
    if (matrix === null || (capabilitiesFor(state, account.key)?.matrix ?? null) === null) {
      return [];
    }
    return [{ accountKey: account.key, handle: account.handle, ...matrix }];
  });
}
