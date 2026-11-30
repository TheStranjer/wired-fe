/**
 * The body of a media window that shows a Matrix image (WFE-380): the full
 * file behind an `mxc://` address, fetched with the window's account's token
 * through the media views' shared cache and fitted to the pane like a post's
 * attachment. The session comes from the surrounding `MatrixMediaProvider`;
 * with none, or when the fetch fails, the window says it cannot show the file.
 * An encrypted file (WFE-395) is opened with the key the line left when it
 * opened the window (../../views/encryptedMedia), and one that does not verify
 * is said so.
 */
import type { JSX } from 'react';

import styles from './MediaViewer.module.css';
import { useT } from '../../i18n/I18nProvider';
import { openedSource } from '../../views/encryptedMedia';
import { useMatrixMedia } from '../../views/useMatrixMedia';

/** Props of {@link MatrixMediaFull}. */
type MatrixMediaFullProps = {
  /** The `mxc://` address of the file. */
  readonly mxc: string;
  /** The window's title, which names the image for assistive technology. */
  readonly title: string;
};

/** The file at {@link MatrixMediaFullProps.mxc}, a notice while it loads or if it cannot be had. */
export function MatrixMediaFull(props: MatrixMediaFullProps): JSX.Element {
  const state = useMatrixMedia(props.mxc, null, openedSource(props.mxc));
  const t = useT();
  switch (state.kind) {
    case 'loading':
      return <p className={styles['notice']}>{t('features.media.loading')}</p>;
    case 'failed':
      return <p className={styles['error']}>{t('views.matrix_media.failed')}</p>;
    case 'unverified':
      return <p className={styles['error']}>{t('views.matrix_media.unverified')}</p>;
    case 'ready':
      return (
        <div className={styles['viewer']}>
          <div className={styles['stage']}>
            <img
              alt={props.title}
              className={styles['media']}
              referrerPolicy="no-referrer"
              src={state.url}
            />
          </div>
        </div>
      );
  }
}
