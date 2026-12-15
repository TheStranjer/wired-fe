/**
 * Where an account's default timeline is kept (decisions 17 and 28): the
 * shared `wired` settings where the server has a settings store, so Wired
 * Droid sees it, else this browser's settings.
 */
import { type DefaultsStore, readLocalDefault, writeLocalDefault } from './localDefaultTimeline';
import type { StoredAccount } from '../accounts/accountStore';
import type { SettingsStoreError } from '../api/endpoints/settingsStore';
import { getSharedSettings, patchDefaultTimeline } from '../api/endpoints/sharedSettings';
import type { DefaultTimeline } from '../api/schemas/sharedSettings';
import { type Result, ok } from '../lib/result';

/** What reading and saving need: the local settings store, and whether the server has one. */
export type DefaultDeps = { readonly store: DefaultsStore; readonly hasSettingsStore: boolean };

/** {@link account}'s chosen default timeline: the shared store where the server has one, else local. */
export async function readDefaultTimeline(
  account: StoredAccount,
  deps: DefaultDeps,
): Promise<Result<DefaultTimeline | null, SettingsStoreError>> {
  if (deps.hasSettingsStore) {
    const answer = await getSharedSettings(account);
    if (answer.ok) {
      return ok(answer.value.defaultTimeline);
    }
    if (answer.error.kind !== 'unsupported') {
      return answer;
    }
  }
  return ok(readLocalDefault(deps.store, account.key));
}

/** Saves {@link value} the same way. */
export async function writeDefaultTimeline(
  account: StoredAccount,
  value: DefaultTimeline,
  deps: DefaultDeps,
): Promise<Result<null, SettingsStoreError>> {
  if (deps.hasSettingsStore) {
    const answer = await patchDefaultTimeline(account, value);
    if (answer.ok) {
      return ok(null);
    }
    if (answer.error.kind !== 'unsupported') {
      return answer;
    }
  }
  writeLocalDefault(deps.store, account.key, value);
  return ok(null);
}
