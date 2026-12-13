/**
 * The flag vocabulary of the capabilities (decision 5): every UI feature
 * WiredFE can switch on, and which advertised feature strings of the Pleroma
 * dialect turn which of them on. ./capabilities decides who gets what.
 */

/** Every UI feature WiredFE can switch on, for code that has to check a stored flag. */
export const FEATURE_FLAGS = [
  'emojiReactions',
  'customEmojiReactions',
  'quotePosting',
  'editing',
  'localOnlyPosts',
  'markdown',
  'passwordResetApi',
  'settingsStore',
  'scrobbles',
  'homeMarker',
  'notificationsMarker',
  'filtersV1',
  'unreadCount',
  'explicitAddressing',
  'connectedTimeline',
  'trends',
  'connectedSettings',
] as const;

/** A UI feature WiredFE can switch on (decision 5); never a raw feature string. */
export type FeatureFlag = (typeof FEATURE_FLAGS)[number];

/** Feature strings of the Pleroma dialect that turn on a flag when advertised. */
const PLEROMA_FEATURE_FLAGS: readonly (readonly [string, FeatureFlag])[] = [
  ['pleroma_emoji_reactions', 'emojiReactions'],
  ['pleroma_custom_emoji_reactions', 'customEmojiReactions'],
  ['quote_posting', 'quotePosting'],
  ['editing', 'editing'],
  ['pleroma_explicit_addressing', 'explicitAddressing'],
  ['wired:connected_timeline', 'connectedTimeline'],
  ['wired:trends', 'trends'],
  ['wired:connected_settings', 'connectedSettings'],
];

/** The flags of the table whose feature string is in {@link advertised}, in table order. */
export function advertisedFlags(advertised: ReadonlySet<string>): readonly FeatureFlag[] {
  return PLEROMA_FEATURE_FLAGS.filter(([feature]) => advertised.has(feature)).map(
    ([, flag]) => flag,
  );
}
