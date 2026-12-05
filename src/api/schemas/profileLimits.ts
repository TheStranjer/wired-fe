/**
 * The profile limits the instance documents publish (decision 5): Mastodon
 * keeps them under v2 `configuration.accounts`, the Pleroma dialect under v1
 * `pleroma.metadata.fields_limits`. Only the numbers a document really carries
 * survive; the defaults for the rest are the capability builder's.
 */

import { nonNegativeInt, readKey } from './pollLimits';

/** How much a profile may hold on an instance. */
export type ProfileLimits = {
  readonly maxFields: number;
  readonly nameLength: number;
  readonly valueLength: number;
  readonly bioLength: number;
  readonly displayNameLength: number;
};

/** Each limit with the key one document publishes it under. */
type Keys = readonly (readonly [keyof ProfileLimits, string])[];

/** Mastodon's `configuration.accounts` keys. */
const MASTODON_KEYS: Keys = [
  ['maxFields', 'max_profile_fields'],
  ['displayNameLength', 'max_display_name_length'],
  ['bioLength', 'max_note_length'],
];

/** The Pleroma dialect's `fields_limits` keys. */
const PLEROMA_KEYS: Keys = [
  ['maxFields', 'max_fields'],
  ['nameLength', 'name_length'],
  ['valueLength', 'value_length'],
];

/** What an instance document adds to its summary: the limits, or nothing at all. */
export type PublishedProfileLimits = { readonly profileLimits?: Partial<ProfileLimits> };

/** The limits of {@link block} under {@link keys}; the key is left out when it holds none. */
function published(block: unknown, keys: Keys): PublishedProfileLimits {
  const found: { -readonly [K in keyof ProfileLimits]?: number } = {};
  for (const [name, key] of keys) {
    const value = nonNegativeInt(readKey(block, key));
    if (value !== null) {
      found[name] = value;
    }
  }
  return Object.keys(found).length === 0 ? {} : { profileLimits: found };
}

/** The limits of a Mastodon `configuration.accounts` block. */
export function mastodonProfileLimits(accounts: unknown): PublishedProfileLimits {
  return published(accounts, MASTODON_KEYS);
}

/** The limits of a `pleroma.metadata.fields_limits` block. */
export function pleromaProfileLimits(fieldsLimits: unknown): PublishedProfileLimits {
  return published(fieldsLimits, PLEROMA_KEYS);
}
