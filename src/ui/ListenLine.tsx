/**
 * One listen as a line (decision 23): `♪ Artist — Title (Album) · 4:12 · 3h`,
 * each missing part left out, with `· via <app>` before the age when asked for.
 * The title is a link when the listen's address is an http(s) one; the address
 * is a remote server's string, so anything else stays plain text. Purely
 * presentational.
 */
import type { JSX } from 'react';

import { Age } from './Age';
import styles from './ListenLine.module.css';
import { useT } from '../i18n/I18nProvider';
import type { Translate } from '../i18n/messages';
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
  readonly source: string | null;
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

/** ` · via <app>` for a named app, else nothing. */
function sourcePart(t: Translate, source: string | null): string | undefined {
  return source === null ? undefined : ` · ${t('ui.listen_line.source', { source })}`;
}

/** One listen of a scrollback. */
export function ListenLine(props: {
  readonly listen: ListenView;
  readonly clockFormat: ClockFormat;
  /** Whether to name the app the listen was played in. */
  readonly showSource?: boolean;
}): JSX.Element {
  const t = useT();
  const { title, artist, album, lengthMs, externalLink, source, createdAt } = props.listen;
  const { showSource = false } = props;
  return (
    <div className={styles['line']}>
      <span aria-hidden="true" className={styles['note']}>
        ♪
      </span>{' '}
      {artist === null || artist === '' ? undefined : `${artist} — `}
      <Title link={externalLink} title={title} />
      {album === null || album === '' ? undefined : ` (${album})`}
      {lengthMs === null ? undefined : ` · ${formatLength(lengthMs)}`}
      {sourcePart(t, showSource ? source : null)}
      {' · '}
      <Age date={new Date(createdAt)} format={props.clockFormat} />
    </div>
  );
}
