/**
 * The persisted stores a command may read and write (decision 10), apart from
 * ./types so that file stays within its size limit.
 */
import type { AccountStore } from '../accounts/accountStore';
import type { SyncStore } from '../accounts/syncPrefs';
import type { Store } from '../storage/store';

/** The stores of `CommandContext`. */
export type CommandStores = {
  readonly apps: Store;
  readonly login: Store;
  readonly accounts: AccountStore;
  readonly settings: Store;
  /** Which accounts hold the synced desk, local only (decision 17). */
  readonly sync: SyncStore;
  /** Per-session store (`sessionStorage`) of the instance profiles detected this session (decision 5). */
  readonly profiles: Store;
};
