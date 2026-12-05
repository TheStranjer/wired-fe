/**
 * The body of one post row or card: the plain markup, or a content-warning
 * button followed by the markup once revealed. The button reads `[CW: …]` in a
 * row; on a card it is the warning behind a pixel glyph (decision 20). Purely presentational (AGENTS.md "Layout"): which
 * warning the row carries comes from its props, and pressing the button is
 * {@link PostRow}'s `onToggleReveal` — holding the reveal in app state is the
 * state layer's job. While hidden the content is not rendered at all.
 */
import type { JSX } from 'react';

import type { EmojiRef } from './emojify';
import { Glyph } from './Glyph';
import styles from './PostBody.module.css';
import { RemoteHtml } from './RemoteHtml';
import { useT } from '../i18n/I18nProvider';

/** Props of {@link PostBody}: the body and the one move the row offers it. */
export type PostBodyProps = {
  /** The body as hostile remote HTML; {@link RemoteHtml} sanitizes it. */
  readonly contentHtml: string;
  /** The post's own custom emoji, rendered inline in the body. */
  readonly emojis: readonly EmojiRef[];
  /** Whether a quote card shows, so the body's "RE:/RT: link" fallback goes. */
  readonly hasQuoteCard: boolean;
  /** The content warning text; the empty string means there is none. */
  readonly spoilerText: string;
  /** Whether the body is drawn on a card rather than in a row. */
  readonly card?: boolean;
  /** Whether a warned body is shown; meaningless without a warning. */
  readonly revealed: boolean;
  /** Called when the content-warning button is pressed. */
  readonly onToggleReveal: () => void;
};

/** The warning button: `[CW: …]` text in a row, a glyph and the warning on a card. */
function Warning(
  props: Pick<PostBodyProps, 'card' | 'spoilerText' | 'revealed' | 'onToggleReveal'>,
): JSX.Element {
  const { card = false, spoilerText: text, revealed, onToggleReveal } = props;
  const t = useT();
  return (
    <button
      aria-expanded={revealed}
      aria-label={card ? t('ui.post_body.content_warning_label', { text }) : undefined}
      className={styles[card ? 'cardSpoiler' : 'spoiler']}
      onClick={onToggleReveal}
      type="button"
    >
      {card ? (
        <>
          <Glyph name="contentWarning" />
          <span>{t('ui.post_body.content_warning_card', { text })}</span>
        </>
      ) : (
        t('ui.post_body.content_warning', { text })
      )}
    </button>
  );
}

/**
 * The body: plain markup, or the warning button followed by the markup once
 * revealed. While hidden the content is not rendered at all.
 */
export function PostBody(props: PostBodyProps): JSX.Element {
  const { contentHtml, emojis, hasQuoteCard, spoilerText, revealed } = props;

  const body = (
    <RemoteHtml dropQuoteFallback={hasQuoteCard} emojis={emojis} html={contentHtml} inline />
  );
  if (spoilerText === '') {
    return body;
  }
  return (
    <>
      <Warning {...props} />
      {revealed ? <> {body}</> : undefined}
    </>
  );
}
