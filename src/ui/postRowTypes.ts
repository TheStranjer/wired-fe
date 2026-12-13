/**
 * The props of {@link PostRow}, the twin of ./postCardTypes: kept apart from
 * the component so the row and the card can name them without the row's file
 * holding them.
 */
import type { ReactNode, Ref } from 'react';

import type { EmojiRef } from './emojify';
import type { OpenMedia } from './mediaClick';
import type { MediaItem } from './MediaList';
import type { PollViewData } from './PollView';
import type { PostMetaProps } from './PostMeta';
import type { QuoteBlockProps } from './QuoteBlock';
import type { Via } from './ViaMark';
import type { ClickModifiers } from '../lib/clickModifiers';
import type { ClockFormat } from '../lib/time';

/**
 * Props of {@link PostRow}: what the row itself shows, plus {@link PostMetaProps}
 * — the metadata that goes after the body is exactly what PostMeta takes.
 */
export type PostRowProps = {
  /** The row's DOM node, so the view can keep a new selection in view. */
  readonly ref?: Ref<HTMLElement> | undefined;
  /** The short row label, e.g. "a3"; commands and hotkeys refer to posts by it. */
  readonly label: string;
  /** The moment of the post, shown by {@link Timestamp}. */
  readonly date: Date;
  /** How the clock is rendered. */
  readonly clockFormat: ClockFormat;
  /** The account a multi-account feed's item came through, drawn dim after the
   * clock; null in every other window. */
  readonly via: Via | null;
  /** True on a line of a profile's pinned footer, which says so. */
  readonly pinned?: boolean | undefined;
  /** Why the Connected timeline shows this post, drawn dim above it; absent in every other window. */
  readonly reason?: ReactNode;
  /** The author, shown by {@link Nick}. */
  readonly author: {
    readonly handle: string;
    readonly fullHandle: string;
    readonly self: boolean;
  };
  /** Who boosted this post, shown as `⟳ <bob> boosted` above the row; null
   * when nothing boosted it. */
  readonly boostedBy: {
    readonly handle: string;
    readonly fullHandle: string;
  } | null;
  /** Who the post answers, e.g. "@carol" or "a thread"; null when it answers
   * nobody. Shown as `↳ re …: ` before the body. */
  readonly replyTo: string | null;
  /** The post this one quotes, drawn as the dim ┌ excerpt line under it by
   * {@link QuoteBlock}; null when it quotes nothing. */
  readonly quote: QuoteBlockProps | null;
  /** The body as hostile remote HTML; {@link PostBody} sanitizes it. */
  readonly contentHtml: string;
  /** The post's own custom emoji, rendered inline in the body. */
  readonly emojis: readonly EmojiRef[];
  /** The content warning text; the empty string means there is none. */
  readonly spoilerText: string;
  /** Whether a warned body is shown; meaningless without a warning. */
  readonly revealed: boolean;
  /** The post's poll, its option lines below the body; null when the post
   * carries none. Shown by {@link PollView}. */
  readonly poll: PollViewData | null;
  /** The post's attachments, one placeholder line each below the body; empty
   * when it carries none. */
  readonly media: readonly MediaItem[];
  /** Whether the author marked the post sensitive; its media never opens by
   * itself and says so. */
  readonly sensitive: boolean;
  /** Whether media starts open (the reader's `expandMedia` setting). */
  readonly autoExpand: boolean;
  /** Opens the attachment at a zero-based index in the media window (WFE-264);
   * absent leaves every attachment link to the browser. */
  readonly onOpenMedia?: OpenMedia | undefined;
  /** True for the row the user is on; marks it with aria-current. */
  readonly selected: boolean;
  /** Called when the content-warning button is pressed. */
  readonly onToggleReveal: () => void;
  /** Called when the row itself is clicked, not one of its controls. */
  readonly onSelect: () => void;
  /** Called when the row is double-clicked outside its controls: pop its thread out. */
  readonly onPop: () => void;
  /** Called with the click when the nick is clicked. */
  readonly onSelectAuthor: (click: ClickModifiers) => void;
  /** Called with the click when the booster is clicked; omit to leave it plain. */
  readonly onSelectBooster?: ((click: ClickModifiers) => void) | undefined;
  /** Called with the href of a link in the body that was clicked, and the
   * click; returns true when the app opened it itself, so the browser must not. */
  readonly onContentLink: (href: string, click: ClickModifiers) => boolean;
} & PostMetaProps;
