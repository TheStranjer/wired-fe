/**
 * The one place raw HTML renders (AGENTS.md Security, decision 10): status,
 * bio and display-name markup from arbitrary servers, sanitized before it
 * reaches the DOM by {@link sanitizeRemoteHtml} (the `fedi` profile) or, for
 * Matrix message bodies, {@link sanitizeMatrixHtml} (the `matrix` profile).
 * ESLint allows `dangerouslySetInnerHTML` only in this file; everywhere else
 * it is a hard error, so this component is the single HTML sink by
 * construction. A post's custom emoji are applied to the sanitized markup by
 * {@link emojify}, so the only images that ever render here are the ones that
 * module builds from the status's own emoji list; the Matrix profile renders
 * no image source at all, only `data-mxc` placeholders.
 */
import { useMemo } from 'react';
import type { JSX } from 'react';

import { emojify, type EmojiRef } from './emojify';
import styles from './RemoteHtml.module.css';
import { sanitizeRemoteHtml } from './sanitize';
import { sanitizeMatrixHtml } from './sanitizeMatrix';
import { onSpoilerClick, onSpoilerKeyDown } from './spoilerReveal';

/** Which sanitizing profile applies: fediverse posts, or Matrix `org.matrix.custom.html`. */
type RemoteHtmlProfile = 'fedi' | 'matrix';

/** Props of {@link RemoteHtml}. */
export type RemoteHtmlProps = {
  /** Hostile remote HTML; sanitized before rendering, never as typed. */
  readonly html: string;
  /** The sanitizing profile; the default is `fedi`. */
  readonly profile?: RemoteHtmlProfile;
  /** Render an inline `span` root instead of the default block `div`. */
  readonly inline?: boolean;
  /** The post's own custom emoji; their `:shortcode:` text renders as images. */
  readonly emojis?: readonly EmojiRef[] | undefined;
  /** Drop the quote's "RE:/RT: link" fallback, because a quote card shows. */
  readonly dropQuoteFallback?: boolean;
};

/** Sanitized remote markup: the app's only raw-HTML rendering component. */
export function RemoteHtml(props: RemoteHtmlProps): JSX.Element {
  const { html, profile = 'fedi', inline = false, emojis, dropQuoteFallback = false } = props;
  const safeHtml = useMemo(() => {
    if (profile === 'matrix') {
      return sanitizeMatrixHtml(html);
    }
    const sanitized = sanitizeRemoteHtml(html, { dropQuoteFallback });
    return emojis === undefined || emojis.length === 0 ? sanitized : emojify(sanitized, emojis);
  }, [html, profile, emojis, dropQuoteFallback]);

  const Root = inline ? 'span' : 'div';
  const spoilers = profile === 'matrix';
  return (
    <Root
      className={[styles['root'], spoilers ? styles['matrix'] : undefined].join(' ')}
      dangerouslySetInnerHTML={{ __html: safeHtml }}
      onClick={spoilers ? onSpoilerClick : undefined}
      onKeyDown={spoilers ? onSpoilerKeyDown : undefined}
    />
  );
}
