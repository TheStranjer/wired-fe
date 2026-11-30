/**
 * Where an account stands with cross-signing (WFE-384): one
 * {@link CrossSigningState} per account, and the listeners that hear it change.
 * The setup (./crossSigning) writes it; the status lines and any UI read it. A
 * listener that throws is skipped, so one broken subscriber never stops the
 * others.
 */

/**
 * The account's cross-signing identity:
 * - `unknown`: not found out yet;
 * - `ready`: the server has our keys and this device holds the private ones;
 * - `needsVerification`: the server has keys this device does not hold, so
 *   it must be verified or restored with the recovery key elsewhere;
 * - `resetRequired`: the server refused to replace existing keys without
 *   approval, which happens at the account page;
 * - `error`: something failed on the way.
 */
export type CrossSigningState =
  'unknown' | 'ready' | 'needsVerification' | 'resetRequired' | 'error';

/** Hears that the account {@link accountKey} reached {@link state}. */
type Listener = (accountKey: string, state: CrossSigningState) => void;

/** The state of each account that has one. */
const STATES = new Map<string, CrossSigningState>();

/** Who hears about changes. */
const LISTENERS = new Set<Listener>();

/** The cross-signing state of {@link accountKey}; `unknown` until it is found out. */
export function crossSigningState(accountKey: string): CrossSigningState {
  return STATES.get(accountKey) ?? 'unknown';
}

/** Calls {@link listener} on every change of any account's state; the returned function stops it. */
export function onCrossSigningChange(listener: Listener): () => void {
  LISTENERS.add(listener);
  return () => {
    LISTENERS.delete(listener);
  };
}

/** Sets the state of {@link accountKey}; listeners hear it only when it differs from the current one. */
export function setCrossSigningState(accountKey: string, state: CrossSigningState): void {
  if (crossSigningState(accountKey) === state) {
    return;
  }
  STATES.set(accountKey, state);
  for (const listener of LISTENERS) {
    try {
      listener(accountKey, state);
    } catch {
      // A broken listener must not stop the ones after it.
    }
  }
}
