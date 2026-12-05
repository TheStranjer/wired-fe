/**
 * One listen as a line (decision 23): `♪ Artist — Title (Album) · 4:12 · 3h`,
 * each missing part left out. The title is a link when the listen's address is
 * an http(s) one; the address is a remote server's string, so anything else
 * stays plain text. Purely presentational.
 */
import type { JSX } from 'react';

import { Age } from './Age';
import styles from './ListenLine.module.css';
import { useT } from '../i18n/I18nProvider';
import type { ClockFormat } from '../lib/time';
import { formatLength } from '../lib/trackLength';
import { webUrl } from '../lib/webUrl';

/** What the line shows of one listen. */
export type ListenView = {
  readonly title: string;
  readonly artist: string | null;
  readonly album: string | null;
  readonly lengthMs: number | null;
  readonly externalLink: string | null;
  readonly createdAt: string;
};

/** The title, linked when the address may be; a blank one reads as untitled. */
function Title(props: { readonly title: string; readonly link: string | null }): JSX.Element {
  const t = useT();
  const text = props.title.trim() === '' ? t('ui.listen_line.untitled') : props.title;
  const href = props.link === null ? null : webUrl(props.link);
  return href === null ? (
    <span>{text}</span>
  ) : (
    <a className={styles['link']} href={href} rel="noopener noreferrer" target="_blank">
      {text}
    </a>
  );
}

/** One listen of a scrollback. */
export function ListenLine(props: {
  readonly listen: ListenView;
  readonly clockFormat: ClockFormat;
}): JSX.Element {
  const { title, artist, album, lengthMs, externalLink, createdAt } = props.listen;
  return (
    <div className={styles['line']}>
      <span aria-hidden="true" className={styles['note']}>
        ♪
      </span>{' '}
      {artist === null || artist === '' ? undefined : `${artist} — `}
      <Title link={externalLink} title={title} />
      {album === null || album === '' ? undefined : ` (${album})`}
      {lengthMs === null ? undefined : ` · ${formatLength(lengthMs)}`}
      {' · '}
      <Age date={new Date(createdAt)} format={props.clockFormat} />
    </div>
  );
}
