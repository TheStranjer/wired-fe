/**
 * The fixed words of a notification card (./NotificationCard): the icon each
 * kind leads its line with, and the message of what the kinds that act on a
 * post say after the actor. Data only; the message is read with `t()` when a
 * card is drawn, never at module load (decision 19).
 */
import type { NotificationKind } from '../api/schemas/notification';
import type { MessageKey } from '../i18n/messages';
import type { GlyphName } from '../ui/glyphs';

/** What a kind leads its line with: a pixel glyph (decision 20) or plain text. */
export type NotificationIconData = { readonly glyph: GlyphName } | { readonly text: string };

/** The mark of every kind without a glyph of its own. */
const PLAIN: NotificationIconData = { text: '*' };

/** The icon each kind leads its line with; a reaction's own emoji replaces it. */
export const ICONS: Readonly<Record<NotificationKind, NotificationIconData>> = {
  mention: { glyph: 'reply' },
  quote: { glyph: 'quote' },
  favourite: { glyph: 'favourite' },
  reblog: { glyph: 'boost' },
  reaction: { glyph: 'react' },
  poll: { glyph: 'poll' },
  update: { glyph: 'compose' },
  status: { glyph: 'notifications' },
  follow: { glyph: 'account' },
  follow_request: { glyph: 'account' },
  move: PLAIN,
  quoted_update: { glyph: 'compose' },
  sign_up: PLAIN,
  report: PLAIN,
  chat_mention: PLAIN,
  severed_relationships: PLAIN,
  moderation_warning: PLAIN,
  annual_report: PLAIN,
  other: PLAIN,
};

/** The message of what the kinds that act on a post say after the actor. */
export const VERBS: Partial<Record<NotificationKind, MessageKey>> = {
  mention: 'views.notification_card.mention',
  quote: 'views.notification_card.quote',
  favourite: 'views.notification_card.favourite',
  reblog: 'views.notification_card.reblog',
  reaction: 'views.notification_card.reaction',
  update: 'views.notification_card.update',
  status: 'views.notification_card.status',
};
