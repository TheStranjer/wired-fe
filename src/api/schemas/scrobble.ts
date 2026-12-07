/**
 * The Scrobble entity schema (decision 23): one listen as Wired, Pleroma and
 * Akkoma report it, normalized to the internal {@link Scrobble}. The link is
 * read from `external_link` and from `externalLink`, the former winning when
 * both are set. `artist`, `album`, `length`, `source` and the link fall back to
 * null, a blank `source` too; an empty `title` is kept as it is, for the UI to
 * decide. The link is a remote
 * server's string, unchecked: whoever shows it as a link vets it first.
 */
import * as v from 'valibot';

import { type Account, AccountSchema } from './account';
import { normalizeLengthMs } from '../../lib/trackLength';

/** One listen of an account, as WiredFE models it. */
export type Scrobble = {
  readonly id: string;
  readonly account: Account;
  readonly title: string;
  readonly artist: string | null;
  readonly album: string | null;
  /**
   * The track's length in milliseconds; null when unknown. A server's `length`
   * below 10000 is read as seconds, as some scrobblers send seconds.
   */
  readonly lengthMs: number | null;
  readonly externalLink: string | null;
  /** The name of the app the listen was played in. */
  readonly source: string | null;
  readonly createdAt: string;
};

/** An optional wire string: absent and null both read as null. */
const OptionalStringSchema = v.optional(v.nullable(v.string()), null);

/** The wire shape, both spellings of the link included. */
const ScrobbleWireSchema = v.object({
  id: v.string(),
  account: AccountSchema,
  title: v.string(),
  artist: OptionalStringSchema,
  album: OptionalStringSchema,
  length: v.optional(v.nullable(v.number()), null),
  external_link: OptionalStringSchema,
  externalLink: OptionalStringSchema,
  source: OptionalStringSchema,
  created_at: v.string(),
});

/** Parses a Wired or Pleroma scrobble into the internal {@link Scrobble}. */
export const ScrobbleSchema: v.GenericSchema<unknown, Scrobble> = v.pipe(
  ScrobbleWireSchema,
  v.transform(({ length, external_link, externalLink, source, created_at, ...scrobble }) => ({
    ...scrobble,
    lengthMs: normalizeLengthMs(length),
    externalLink: external_link ?? externalLink,
    source: source === null || source.trim() === '' ? null : source,
    createdAt: created_at,
  })),
);
