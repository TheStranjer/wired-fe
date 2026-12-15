/**
 * The default timeline on a server without a settings store (decision 28):
 * kept in this browser's settings store, one entry per account key. A stored
 * value that does not read as one is as good as none. The store is handed in
 * ({@link DefaultsStore}): this layer may not import src/storage.
 */
import { type DefaultTimeline, LocalDefaultsSchema } from '../api/schemas/sharedSettings';

/** The key of the `settings` store that holds every account's choice. */
const KEY = 'default-timeline';

/** Every account's choice, by account key. */
type LocalDefaults = Readonly<Record<string, DefaultTimeline>>;

/** The part of the `settings` `Store` (src/storage/store.ts) the local copy needs. */
export type DefaultsStore = {
  readonly get: (key: string, schema: typeof LocalDefaultsSchema) => LocalDefaults | undefined;
  readonly set: (key: string, value: unknown) => boolean;
};

/** Every account's stored choice; none when nothing readable is stored. */
function stored(store: DefaultsStore): LocalDefaults {
  return store.get(KEY, LocalDefaultsSchema) ?? {};
}

/** The timeline {@link accountKey} chose in this browser; null when it chose none. */
export function readLocalDefault(store: DefaultsStore, accountKey: string): DefaultTimeline | null {
  return stored(store)[accountKey] ?? null;
}

/** Keeps {@link value} for {@link accountKey}; false when storage takes nothing. */
export function writeLocalDefault(
  store: DefaultsStore,
  accountKey: string,
  value: DefaultTimeline,
): boolean {
  return store.set(KEY, { ...stored(store), [accountKey]: value });
}
