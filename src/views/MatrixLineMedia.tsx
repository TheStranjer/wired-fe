/**
 * The media of a Matrix line (decision 15, WFE-380), by the kind of its
 * message: an `m.image` is a 320×240 thumbnail that opens the file at full size
 * in the media window (placed by the click, decision 13), an `m.video` or
 * `m.audio` is a poster and a play button,
 * and an `m.file` is its name and size with a download button. Everything is
 * fetched with the account's token (./MatrixMediaContext), sensitive media sits
 * behind the cover, and nothing autoplays.
 */
import { useState } from 'react';
import type { JSX } from 'react';

import { fileSource, rememberOpened, thumbnailSource } from './encryptedMedia';
import { MatrixCovered } from './MatrixCovered';
import { downloadMedia } from './matrixDownload';
import { MatrixImage } from './MatrixImage';
import styles from './MatrixLineMedia.module.css';
import { useMatrixMediaSession } from './MatrixMediaContext';
import { IMAGE_THUMBNAIL, fitSize } from './matrixMediaSize';
import { MatrixPlayer } from './MatrixPlayer';
import { formatBytes } from '../i18n/formatBytes';
import { useLocale, useT } from '../i18n/I18nProvider';
import type { ClickModifiers } from '../lib/clickModifiers';
import type { MatrixMedia } from '../matrix/lines/types';
import { matrixMediaOpen } from '../state/mediaWindow';
import { clickOpen } from '../state/placementFromClick';
import { useAppDispatch, useAppState } from '../state/StateContext';
import { onMiddleClick } from '../ui/middleClick';

/** Props of {@link MatrixLineMedia}. */
export type MatrixLineMediaProps = {
  readonly media: MatrixMedia;
  /** The account of the window the line is in; the media window opens as it. */
  readonly accountKey: string | null;
  /** Hide the media behind the sensitive cover until the reader opens it. */
  readonly sensitive?: boolean;
};

/** An image's thumbnail, a button that opens the full file in the media window, placed by the click. */
function ImageMedia(props: Pick<MatrixLineMediaProps, 'media' | 'accountKey'>): JSX.Element {
  const { media, accountKey } = props;
  const state = useAppState();
  const dispatch = useAppDispatch();
  const t = useT();
  const open = (click: ClickModifiers): void => {
    rememberOpened(media);
    dispatch(clickOpen(state.settings, matrixMediaOpen(accountKey, media), click));
  };
  const name = media.name === '' ? t('views.matrix_media.image_alt_none') : media.name;
  const { width, height } = fitSize(media.width, media.height, IMAGE_THUMBNAIL);
  const source = thumbnailSource(media) ?? fileSource(media);
  const image = (
    <MatrixImage
      alt={name}
      height={height}
      mxc={source?.file.url ?? media.url}
      source={source}
      thumbnail={IMAGE_THUMBNAIL}
      width={width}
    />
  );
  return (
    <button
      aria-label={t('views.matrix_media.open_full', { name })}
      className={styles['open']}
      onAuxClick={onMiddleClick(open)}
      onClick={open}
      type="button"
    >
      {image}
    </button>
  );
}

/** A file's name, size and a download button. */
function FileMedia(props: { readonly media: MatrixMedia }): JSX.Element {
  const { media } = props;
  const session = useMatrixMediaSession();
  const locale = useLocale();
  const t = useT();
  const [status, setStatus] = useState<'idle' | 'busy' | 'failed' | 'unverified'>('idle');
  const info =
    media.size === null
      ? media.name
      : t('views.matrix_media.file_info', {
          name: media.name,
          size: formatBytes(locale, media.size),
        });
  const download = async (): Promise<void> => {
    setStatus('busy');
    const saved = session === null ? 'failed' : await downloadMedia(session, media);
    setStatus(saved === 'saved' ? 'idle' : saved);
  };
  return (
    <span className={styles['file']}>
      <span>{info}</span>
      <button
        aria-label={t('views.matrix_media.download_label', { name: media.name })}
        className={styles['action']}
        disabled={status === 'busy'}
        onClick={() => {
          void download();
        }}
        type="button"
      >
        {t('views.matrix_media.download')}
      </button>
      {status === 'failed' ? (
        <span className={styles['note']}>{t('views.matrix_media.failed')}</span>
      ) : null}
      {status === 'unverified' ? (
        <span className={styles['note']}>{t('views.matrix_media.unverified')}</span>
      ) : null}
    </span>
  );
}

/** The media of one Matrix line, drawn by its kind. */
export function MatrixLineMedia(props: MatrixLineMediaProps): JSX.Element {
  const { media, accountKey, sensitive = false } = props;
  switch (media.kind) {
    case 'image':
      return (
        <MatrixCovered sensitive={sensitive}>
          <ImageMedia accountKey={accountKey} media={media} />
        </MatrixCovered>
      );
    case 'video':
    case 'audio':
      return (
        <MatrixCovered sensitive={sensitive}>
          <MatrixPlayer media={media} />
        </MatrixCovered>
      );
    case 'file':
      return <FileMedia media={media} />;
  }
}
