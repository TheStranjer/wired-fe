/**
 * The props of {@link PostCard} (decision 15), kept apart from the component so
 * the card's parts can name them without importing it back.
 */
import type { ReactNode } from 'react';

import type { ChatMark, DmRecipient } from './cardDm';
import type { EmojiRef } from './emojify';
import type { LinkCardData } from './LinkCard';
import type { PostActionLine, PostActionLines, ReactPicker } from './postActionTypes';
import type { PostRowProps } from './postRowTypes';
import type { TimestampStyle } from '../lib/time';

/** An account's picture URLs: the (maybe animated) image and its still. */
type AvatarUrls = { readonly src: string; readonly staticSrc: string };

/** Props of {@link PostCard}: the row's props, with the author and the booster
 * carrying their pictures, the author a display name, switches for avatars and
 * images and the action bar's command lines. */
export type PostCardProps = Omit<PostRowProps, 'author' | 'boostedBy'> & {
  /** The author: the row's nick data, their picture and their display name. */
  readonly author: PostRowProps['author'] & {
    readonly avatar: AvatarUrls;
    /** The name as plain text; may hold `:shortcode:` custom emoji. */
    readonly displayName: string;
    /** The custom emoji the display name may use. */
    readonly displayNameEmojis: readonly EmojiRef[];
  };
  /** Who boosted the post, with their picture; null when nothing boosted it. */
  readonly boostedBy:
    (NonNullable<PostRowProps['boostedBy']> & { readonly avatar: AvatarUrls }) | null;
  /** The author's latest listen, drawn under the top line (decision 23). */
  readonly listen?: ReactNode;
  /** The preview of the page the post links to (decision 15); null without one. */
  readonly preview: LinkCardData | null;
  /** Whether avatars show; false leaves the card text-only. */
  readonly showAvatar: boolean;
  /** Whether media draws as a grid; false leaves the IRC placeholder lines. */
  readonly showImages: boolean;
  /** Whether the card's top line shows the post's age or the clock time. */
  readonly timestamps: TimestampStyle;
  /** The accounts a direct message names besides its author, for its header strip. */
  readonly recipients: readonly DmRecipient[];
  /** The bubble placement in a DM window; null for a card anywhere else. */
  readonly chat: ChatMark | null;
  /** The line each action-bar command runs on this post, by command name
   * (from the registry); a command the backend cannot do has none. */
  readonly actionLines: PostActionLines;
  /** Called with the line of the action-bar button or menu row that was pressed. */
  readonly onAction: (line: PostActionLine) => void;
  /** The `☺` button's emoji picker: its emoji, and what choosing one does (WFE-265). */
  readonly reactPicker: ReactPicker;
  /** True on a card of a signed-out window: the action bar is disabled and says to sign in (WFE-340). */
  readonly readOnly?: boolean | undefined;
};
