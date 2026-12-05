/**
 * The preview of the page a post links to (decision 15): one bordered link
 * holding an optional thumbnail, the site's name, the page's title and its
 * description. Every string comes from a remote server and renders as text,
 * never as HTML, and nothing of the page is embedded. Purely presentational.
 */
import type { JSX } from 'react';

import styles from './LinkCard.module.css';
import { useT } from '../i18n/I18nProvider';

/** The page a post links to, as {@link LinkCard} shows it. */
export type LinkCardData = {
  /** The page's http(s) address. */
  readonly url: string;
  readonly title: string;
  /** The empty string leaves the description out. */
  readonly description: string;
  readonly providerName: string;
  /** The page's picture; null when it has none. */
  readonly image: string | null;
};

/** Props of {@link LinkCard}. */
export type LinkCardProps = LinkCardData & {
  /** Whether the reader's settings let the thumbnail load. */
  readonly showImage: boolean;
};

/** One link preview; the whole block opens the page in a new tab. */
export function LinkCard(props: LinkCardProps): JSX.Element {
  const { url, title, description, providerName, image, showImage } = props;
  const t = useT();
  return (
    <a
      aria-label={t('ui.link_card.label', { title, provider: providerName })}
      className={styles['card']}
      href={url}
      rel="noopener noreferrer"
      target="_blank"
    >
      {showImage && image !== null ? (
        <img
          alt=""
          className={styles['thumbnail']}
          decoding="async"
          loading="lazy"
          referrerPolicy="no-referrer"
          src={image}
        />
      ) : undefined}
      <span className={styles['text']}>
        <span className={styles['provider']}>{providerName}</span>
        <span className={styles['title']}>{title}</span>
        {description === '' ? undefined : (
          <span className={styles['description']}>{description}</span>
        )}
      </span>
    </a>
  );
}
