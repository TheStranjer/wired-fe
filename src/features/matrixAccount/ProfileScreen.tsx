/**
 * The `org.matrix.profile` screen (WFE-356): the profile of the account is the
 * `profile` window of its own Matrix user id (the whois of WFE-379), which the
 * button opens where the reader's settings place a profile.
 */

import type { JSX } from 'react';

import styles from './MatrixAccountWindow.module.css';
import type { ScreenProps } from './screenProps';
import { useT } from '../../i18n/I18nProvider';
import { matrixWhoisOpen } from '../../state/matrixWhois';
import { resolvePlacement } from '../../state/placement';
import { useAppDispatch, useAppState } from '../../state/StateContext';

/** The line naming the account's Matrix id, and the button that opens its profile. */
export function ProfileScreen(props: ScreenProps): JSX.Element {
  const t = useT();
  const state = useAppState();
  const dispatch = useAppDispatch();
  const open = (): void => {
    dispatch({
      type: 'openPlaced',
      action: matrixWhoisOpen(props.accountKey, { userId: props.userId, roomId: null }),
      placement: resolvePlacement(state.settings, 'profile', null),
    });
  };
  return (
    <>
      <p className={styles['line']}>
        {t('features.matrix_account.profile_line', { user: props.userId })}
      </p>
      <button type="button" className={styles['button']} onClick={open}>
        {t('features.matrix_account.profile_open')}
      </button>
    </>
  );
}
