/**
 * An `m.video` or `m.audio` line (decision 15): nothing loads and nothing
 * plays until the reader asks. At first the sender's poster (a video's
 * thumbnail, when it uploaded one) and a play button; the click fetches the
 * file with the account's token and swaps in the browser's own player, with
 * its controls and no autoplay.
 */
import { useState } from 'react';
import type { JSX } from 'react';

import { fileSource, thumbnailSource } from './encryptedMedia';
import { MatrixImage } from './MatrixImage';
import styles from './MatrixLineMedia.module.css';
import { IMAGE_THUMBNAIL, fitSize } from './matrixMediaSize';
import { useMatrixMedia } from './useMatrixMedia';
import { useT } from '../i18n/I18nProvider';
import type { MatrixMedia } from '../matrix/lines/types';

/** The sender's poster of a video, or nothing when there is none. */
function Poster(props: { readonly media: MatrixMedia }): JSX.Element | null {
  const { media } = props;
  if (media.thumbnailUrl === null) {
    return null;
  }
  const { width, height } = fitSize(media.width, media.height, IMAGE_THUMBNAIL);
  return (
    <MatrixImage
      alt={media.name}
      height={height}
      mxc={media.thumbnailUrl}
      source={thumbnailSource(media)}
      thumbnail={IMAGE_THUMBNAIL}
      width={width}
    />
  );
}

/** The player of a file that was asked for: a placeholder, then the element with its controls. */
function Playing(props: { readonly media: MatrixMedia }): JSX.Element {
  const { media } = props;
  const state = useMatrixMedia(media.url, null, fileSource(media));
  const t = useT();
  switch (state.kind) {
    case 'loading':
      return <span className={styles['note']}>{t('views.matrix_media.loading')}</span>;
    case 'failed':
      return <span className={styles['note']}>{t('views.matrix_media.failed')}</span>;
    case 'unverified':
      return <span className={styles['note']}>{t('views.matrix_media.unverified')}</span>;
    case 'ready':
      return media.kind === 'video' ? (
        <video aria-label={media.name} className={styles['player']} controls src={state.url}>
          <track kind="captions" />
        </video>
      ) : (
        <audio aria-label={media.name} className={styles['player']} controls src={state.url}>
          <track kind="captions" />
        </audio>
      );
  }
}

/** The poster and play button of a video or audio line, until the reader plays it. */
export function MatrixPlayer(props: { readonly media: MatrixMedia }): JSX.Element {
  const { media } = props;
  const [playing, setPlaying] = useState(false);
  const t = useT();
  if (playing) {
    return <Playing media={media} />;
  }
  return (
    <span className={styles['preview']}>
      <Poster media={media} />
      <button
        aria-label={t('views.matrix_media.play_label', { name: media.name })}
        className={styles['action']}
        onClick={() => {
          setPlaying(true);
        }}
        type="button"
      >
        {t('views.matrix_media.play')}
      </button>
    </span>
  );
}
