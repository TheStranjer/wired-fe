/**
 * Unsent drafts on disk (decision 17, WFE-465): one list per account under
 * its own key of a {@link Store} (the `drafts` namespace), local only and
 * never part of the synced desk, since a draft can hold private text. Every
 * entry is validated on its own, so a corrupt one is dropped without taking
 * the rest. At most {@link MAX_DRAFTS} are kept per account, the oldest by
 * save time dropped first, and drafts older than 30 days are dropped on load.
 */

import * as v from 'valibot';

import type { Store } from './store';

/** The most drafts one account keeps. */
export const MAX_DRAFTS = 50;

/** How long a draft is kept, in ms: 30 days. */
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

const PollSchema = v.object({
  options: v.pipe(v.array(v.string()), v.readonly()),
  expiresIn: v.number(),
  multiple: v.boolean(),
  hideTotals: v.exactOptional(v.boolean()),
});

const AcctsSchema = v.pipe(v.array(v.string()), v.readonly());

/** Recipients as kept: all and addressed; a save from WFE-476 held one list, which was both. */
const RecipientsSchema = v.union([
  v.object({ all: AcctsSchema, addressed: AcctsSchema }),
  v.pipe(
    AcctsSchema,
    v.transform((accts) => ({ all: accts, addressed: accts })),
  ),
]);

const DraftSchema = v.object({
  context: v.string(),
  box: v.picklist(['composer', 'thread', 'dm']),
  to: v.string(),
  text: v.string(),
  spoiler: v.string(),
  visibility: v.picklist(['public', 'unlisted', 'private', 'direct', 'local']),
  poll: v.exactOptional(PollSchema),
  language: v.exactOptional(v.string()),
  recipients: v.exactOptional(RecipientsSchema),
  hadMedia: v.boolean(),
  savedAt: v.number(),
});

/** A draft as it is stored. */
type StoredDraft = v.InferOutput<typeof DraftSchema>;

/** The drafts of every account, as src/state/drafts' `DraftShelf` describes them. */
type Shelf = {
  readonly list: (accountKey: string | null) => readonly StoredDraft[];
  readonly find: (accountKey: string | null, context: string) => StoredDraft | null;
  readonly put: (accountKey: string, draft: Omit<StoredDraft, 'savedAt'>) => void;
  readonly remove: (accountKey: string | null, context: string) => void;
  readonly subscribe: (listener: () => void) => () => void;
  readonly version: () => number;
};

/** Store the list; an empty one leaves no key behind. */
function write(store: Store, accountKey: string, drafts: readonly StoredDraft[]): void {
  if (drafts.length === 0) {
    store.remove(accountKey);
  } else {
    store.set(accountKey, drafts);
  }
}

/** The account's valid, young enough drafts, newest first; what no longer counts is deleted. */
function read(store: Store, accountKey: string, now: number): readonly StoredDraft[] {
  const raw = store.get(accountKey, v.array(v.unknown())) ?? [];
  const kept = raw
    .flatMap((entry) => {
      const parsed = v.safeParse(DraftSchema, entry);
      return parsed.success && now - parsed.output.savedAt <= MAX_AGE_MS ? [parsed.output] : [];
    })
    .toSorted((a, b) => b.savedAt - a.savedAt)
    .slice(0, MAX_DRAFTS);
  if (kept.length !== raw.length) {
    write(store, accountKey, kept);
  }
  return kept;
}

/** The listeners of one shelf and the count of its changes. */
function changes(): Pick<Shelf, 'subscribe' | 'version'> & { readonly changed: () => void } {
  const listeners = new Set<() => void>();
  let count = 0;
  return {
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    version: () => count,
    changed: () => {
      count += 1;
      for (const listener of listeners) {
        listener();
      }
    },
  };
}

/** The drafts kept in {@link store}, stamped and aged by {@link now}. */
export function createDraftShelf(store: Store, now: () => number = () => Date.now()): Shelf {
  const { subscribe, version, changed } = changes();
  const list = (accountKey: string | null): readonly StoredDraft[] =>
    accountKey === null ? [] : read(store, accountKey, now());
  return {
    list,
    find: (accountKey, context) =>
      list(accountKey).find((draft) => draft.context === context) ?? null,
    put: (accountKey, draft) => {
      const others = list(accountKey).filter((other) => other.context !== draft.context);
      write(store, accountKey, [{ ...draft, savedAt: now() }, ...others].slice(0, MAX_DRAFTS));
      changed();
    },
    remove: (accountKey, context) => {
      const drafts = list(accountKey);
      const others = drafts.filter((draft) => draft.context !== context);
      if (accountKey !== null && others.length !== drafts.length) {
        write(store, accountKey, others);
        changed();
      }
    },
    subscribe,
    version,
  };
}
