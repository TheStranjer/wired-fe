/**
 * A Matrix image (decision 15): an `mxc://` file loaded with the account's
 * token (./useMatrixMedia) and drawn from its object URL, because a plain
 * `<img src>` cannot send the `Authorization` header. While it loads, and if it
 * cannot be loaded, a dim text placeholder stands in. Media marked sensitive
 * sits behind the same cover as a post's attachments and is not fetched until
 * the reader opens it. Nothing here autoplays; it is a still image. An
 * encrypted image (WFE-395) is decrypted first; one that does not verify shows
 * only that it could not be verified.
 */
import type { JSX } from 'react';

import { MatrixCovered } from './MatrixCovered';
import styles from './MatrixImage.module.css';
import { useMatrixMedia } from './useMatrixMedia';
import type { MediaThumbnail } from '../api/matrix/media';
import { useT } from '../i18n/I18nProvider';
import type { EncryptedSource } from '../matrix/mediaDecrypt';

/** Props of {@link MatrixImage}. */
export type MatrixImageProps = {
  /** The `mxc://` address of the file. */
  readonly mxc: string;
  /** The text alternative. */
  readonly alt: string;
  /** The size the image is drawn at, in CSS pixels. */
  readonly width: number;
  readonly height: number;
  /** Ask the homeserver for a thumbnail of this size instead of the full file. */
  readonly thumbnail?: MediaThumbnail;
  /** The key of an encrypted file: it is decrypted, and no thumbnail is asked of the server (WFE-395). */
  readonly source?: EncryptedSource | null;
  /** Hide the image behind the sensitive cover until the reader opens it. */
  readonly sensitive?: boolean;
};

/** The image once it may load: a placeholder, then the picture. */
function Loaded(props: Omit<MatrixImageProps, 'sensitive'>): JSX.Element {
  const { mxc, alt, width, height, thumbnail, source } = props;
  const state = useMatrixMedia(mxc, thumbnail ?? null, source ?? null);
  const t = useT();
  switch (state.kind) {
    case 'loading':
      return <span className={styles['placeholder']}>{t('views.matrix_media.loading')}</span>;
    case 'failed':
      return <span className={styles['placeholder']}>{t('views.matrix_media.failed')}</span>;
    case 'unverified':
      return <span className={styles['placeholder']}>{t('views.matrix_media.unverified')}</span>;
    case 'ready':
      return (
        <img
          alt={alt}
          className={styles['image']}
          decoding="async"
          height={height}
          referrerPolicy="no-referrer"
          src={state.url}
          width={width}
        />
      );
  }
}

/** A Matrix image, covered first when it is sensitive. */
export function MatrixImage(props: MatrixImageProps): JSX.Element {
  const { sensitive = false, ...rest } = props;
  return (
    <MatrixCovered sensitive={sensitive}>
      <Loaded {...rest} />
    </MatrixCovered>
  );
}
