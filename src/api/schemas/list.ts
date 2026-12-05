/**
 * The List entity as Mastodon, Wired, Pleroma and Akkoma report it, normalized
 * to one model. Pleroma and Akkoma send only `id` and `title`, so the replies
 * policy reads as null and `exclusive` as false there; a policy this client
 * does not know reads as null too.
 */
import * as v from 'valibot';

/** Whose replies a list shows. */
export const REPLIES_POLICIES = ['followed', 'list', 'none'] as const;

/** One of {@link REPLIES_POLICIES}. */
export type RepliesPolicy = (typeof REPLIES_POLICIES)[number];

/** One list of an account. */
export type List = {
  readonly id: string;
  readonly title: string;
  /** Null when the server does not say. */
  readonly replies_policy: RepliesPolicy | null;
  /** Whether the members are left out of the home timeline. */
  readonly exclusive: boolean;
};

/** Parses one list. */
export const ListSchema: v.GenericSchema<unknown, List> = v.object({
  id: v.string(),
  title: v.string(),
  replies_policy: v.fallback(v.optional(v.nullable(v.picklist(REPLIES_POLICIES)), null), null),
  exclusive: v.optional(v.boolean(), false),
});

/** An array of lists. */
export const ListsSchema: v.GenericSchema<unknown, readonly List[]> = v.array(ListSchema);
