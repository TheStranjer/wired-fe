/**
 * Who hears that an account's recovery was unlocked (WFE-396): the key backup
 * restore starts from it. {@link onRecoveryUnlocked} subscribes, {@link takeUnlocked}
 * tells the restore (WFE-398) that the backup it sees enabled follows an unlock; the unlock
 * (./recoveryUnlock) calls {@link notifyUnlocked} once the account is `ready`.
 * A listener that throws is skipped, so one broken subscriber never stops the
 * others.
 */

/** Hears that the recovery of an account was unlocked. */
type UnlockedListener = () => void;

/** Who hears of an unlock, by account key. */
const LISTENERS = new Map<string, Set<UnlockedListener>>();

/** The accounts unlocked and not yet taken. */
const UNLOCKED = new Set<string>();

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
  UNLOCKED.add(accountKey);
  for (const listener of LISTENERS.get(accountKey) ?? []) {
    try {
      listener();
    } catch {
      // A broken listener must not stop the ones after it.
    }
  }
}

/** Whether {@link accountKey} was unlocked since this was last asked of it; asking forgets it. */
export function takeUnlocked(accountKey: string): boolean {
  return UNLOCKED.delete(accountKey);
}
