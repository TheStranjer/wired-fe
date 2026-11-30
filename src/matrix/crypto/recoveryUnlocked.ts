/**
 * Who hears that an account's recovery was unlocked (WFE-396): the key backup
 * restore starts from it. {@link onRecoveryUnlocked} subscribes; the unlock
 * (./recoveryUnlock) calls {@link notifyUnlocked} once the account is `ready`.
 * A listener that throws is skipped, so one broken subscriber never stops the
 * others.
 */

/** Hears that the recovery of an account was unlocked. */
type UnlockedListener = () => void;

/** Who hears of an unlock, by account key. */
const LISTENERS = new Map<string, Set<UnlockedListener>>();

/** Calls {@link listener} each time {@link accountKey}'s recovery is unlocked; the returned function stops it. */
export function onRecoveryUnlocked(accountKey: string, listener: UnlockedListener): () => void {
  const listeners = LISTENERS.get(accountKey) ?? new Set<UnlockedListener>();
  listeners.add(listener);
  LISTENERS.set(accountKey, listeners);
  return () => {
    listeners.delete(listener);
  };
}

/** Tells the listeners of {@link accountKey}; one that throws never stops the ones after it. */
export function notifyUnlocked(accountKey: string): void {
  for (const listener of LISTENERS.get(accountKey) ?? []) {
    try {
      listener();
    } catch {
      // A broken listener must not stop the ones after it.
    }
  }
}
