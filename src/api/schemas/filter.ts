/**
 * The two filter dialects (decision 15): a v1 filter as `GET /api/v1/filters`
 * lists it (Wired, Pleroma, Akkoma, and Mastodon beside its own), which the
 * client matches itself, and the `FilterResult` a Mastodon 4.0+ puts in a
 * status's `filtered`, which the server already matched. An unknown context is
 * dropped from the list, an unknown `filter_action` reads as `warn`, and a
 * broken item is dropped without failing its list.
 */

import * as v from 'valibot';

/** Where a filter applies. */
export type FilterContext = 'home' | 'notifications' | 'public' | 'thread' | 'account';

/** What a matched post does: collapse, disappear, or keep its media covered. */
type FilterAction = 'warn' | 'hide' | 'blur';

/** A v1 filter: one phrase and where it applies. */
export type FilterV1 = {
  readonly id: string;
  readonly phrase: string;
  readonly context: readonly FilterContext[];
  readonly whole_word: boolean;
  readonly irreversible: boolean;
  readonly expires_at: string | null;
};

/** One filter the server says a status matched. */
export type FilterResult = {
  readonly filter: {
    readonly id: string;
    readonly title: string;
    readonly context: readonly FilterContext[];
    readonly filter_action: FilterAction;
    readonly expires_at: string | null;
  };
  readonly keyword_matches: readonly string[] | null;
  readonly status_matches: readonly string[] | null;
};

const ContextSchema = v.picklist(['home', 'notifications', 'public', 'thread', 'account']);

/** The known contexts of a list; anything else is left out. */
const ContextListSchema = v.pipe(
  v.optional(v.array(v.unknown()), []),
  v.transform((items) => items.filter((item) => v.is(ContextSchema, item))),
);

/** An id, which some backends send as a number. */
const IdSchema = v.pipe(v.union([v.string(), v.number()]), v.transform(String));

const ExpirySchema = v.optional(v.nullable(v.string()), null);

const MatchesSchema = v.optional(v.nullable(v.array(v.string())), null);

/** One v1 filter, as a create and an update answer it. */
export const FilterV1Schema: v.GenericSchema<unknown, FilterV1> = v.object({
  id: IdSchema,
  phrase: v.string(),
  context: ContextListSchema,
  whole_word: v.optional(v.boolean(), false),
  irreversible: v.optional(v.boolean(), false),
  expires_at: ExpirySchema,
});

const FilterResultSchema = v.object({
  filter: v.object({
    id: IdSchema,
    title: v.string(),
    context: ContextListSchema,
    filter_action: v.fallback(v.picklist(['warn', 'hide', 'blur']), 'warn'),
    expires_at: ExpirySchema,
  }),
  keyword_matches: MatchesSchema,
  status_matches: MatchesSchema,
});

/** The items of an array that {@link item} parses; the rest are dropped. */
function listOf<T>(item: v.GenericSchema<unknown, T>): v.GenericSchema<unknown, readonly T[]> {
  return v.pipe(
    v.array(v.unknown()),
    v.transform((raw) =>
      raw.flatMap((one) => {
        const result = v.safeParse(item, one);
        return result.success ? [result.output] : [];
      }),
    ),
  );
}

/** The answer of `GET /api/v1/filters`. */
export const FilterV1ListSchema: v.GenericSchema<unknown, readonly FilterV1[]> =
  listOf<FilterV1>(FilterV1Schema);

/** A status's `filtered`. */
export const FilterResultListSchema: v.GenericSchema<unknown, readonly FilterResult[]> =
  listOf<FilterResult>(FilterResultSchema);
