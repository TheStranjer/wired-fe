/**
 * An author's latest listen under a card's header (decision 23): the scrobble
 * glyph, `artist — title · 12m`, on one line. It is a link when the listen's
 * address is an http(s) one; the address is a remote server's string, so
 * anything else stays plain text. A listen with a blank title, or older than
 * the reader's max age, shows nothing. Screen readers get one full sentence in
 * place of the drawn parts. Purely presentational.
 */
import type { JSX } from 'react';

import { Age } from './Age';
import styles from './CardListenLine.module.css';
import { Glyph } from './Glyph';
import { useNow } from './useNow';
import { formatDay } from '../i18n/format';
import { useLocale, useT } from '../i18n/I18nProvider';
import { ageParts } from '../lib/age';
import type { ClockFormat } from '../lib/time';
import { webUrl } from '../lib/webUrl';

/** What the line shows of one listen. */
type CardListenView = {
  readonly title: string;
  readonly artist: string | null;
  readonly externalLink: string | null;
  readonly createdAt: string;
};

/** The listen, the oldest age still shown and the reader's clock. */
export type CardListenLineProps = {
  readonly listen: CardListenView;
  readonly maxAgeMs: number;
  readonly clockFormat: ClockFormat;
};

/** The sentence read aloud: what, by whom and how long ago. */
function useSpoken(listen: CardListenView, now: Date): string {
  const locale = useLocale();
  const t = useT();
  const then = new Date(listen.createdAt);
  const { unit, amount } = ageParts(then, now);
  const age = t('format.age_ago', { unit, n: amount, date: formatDay(locale, then) });
  const artist = listen.artist?.trim() ?? '';
  return t('ui.listen_line.spoken', {
    hasArtist: artist === '' ? 'no' : 'yes',
    title: listen.title,
    artist,
    age,
  });
}

/** The line, or nothing when there is nothing to show. */
export function CardListenLine(props: CardListenLineProps): JSX.Element | null {
  const { listen, maxAgeMs, clockFormat } = props;
  const now = useNow();
  const spoken = useSpoken(listen, now);
  const date = new Date(listen.createdAt);
  if (listen.title.trim() === '' || now.getTime() - date.getTime() > maxAgeMs) {
    return null;
  }
  const artist = listen.artist?.trim() ?? '';
  const href = listen.externalLink === null ? null : webUrl(listen.externalLink);
  const content = (
    <>
      <span className={styles['spoken']}>{spoken}</span>
      <span aria-hidden="true" className={styles['drawn']}>
        <Glyph name="scrobble" />
        <span className={styles['track']}>
          {artist === '' ? listen.title : `${artist} — ${listen.title}`}
        </span>
        <span>·</span>
        <Age date={date} format={clockFormat} />
      </span>
    </>
  );
  return href === null ? (
    <div className={styles['line']}>{content}</div>
  ) : (
    <a className={styles['line']} href={href} rel="noopener noreferrer" target="_blank">
      {content}
    </a>
  );
}
