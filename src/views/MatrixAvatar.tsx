/**
 * A Matrix avatar (rooms list, member list, room header): the `mxc://` picture
 * as a cropped square thumbnail the homeserver makes, 32×32 for a list row and
 * 96×96 for a header, loaded with the account's token. No picture draws nothing.
 */
import type { JSX } from 'react';

import styles from './MatrixAvatar.module.css';
import { MatrixImage } from './MatrixImage';
import { AVATAR_LARGE, AVATAR_SMALL } from './matrixMediaSize';
import { useT } from '../i18n/I18nProvider';

/** Props of {@link MatrixAvatar}. */
export type MatrixAvatarProps = {
  /** The `mxc://` address of the picture, or null for a room or user with none. */
  readonly mxc: string | null;
  /** The room or user the picture belongs to, for the text alternative. */
  readonly name: string;
  /** `small` is 32×32, `large` 96×96. */
  readonly size: 'small' | 'large';
};

/** The avatar of a room or user, or nothing when it has none. */
export function MatrixAvatar(props: MatrixAvatarProps): JSX.Element | null {
  const { mxc, name, size } = props;
  const t = useT();
  if (mxc === null) {
    return null;
  }
  const thumbnail = size === 'small' ? AVATAR_SMALL : AVATAR_LARGE;
  return (
    <span className={styles['avatar']}>
      <MatrixImage
        alt={t('views.matrix_media.avatar_alt', { name })}
        height={thumbnail.h}
        mxc={mxc}
        thumbnail={thumbnail}
        width={thumbnail.w}
      />
    </span>
  );
}
