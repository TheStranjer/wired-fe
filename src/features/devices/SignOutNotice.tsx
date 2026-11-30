/**
 * What a sign-out of one session left to say (WFE-402): why it failed, or, when
 * the homeserver wants the user to approve it themselves (`uiaRequired`, which
 * OAuth sessions always get), a link to the account page where they can.
 */

import type { JSX } from 'react';

import styles from './Devices.module.css';
import type { SignOutState } from './useSignOut';
import { useT } from '../../i18n/I18nProvider';

/** The notice for {@link state} about the session called {@link name}; nothing while there is none. */
export function SignOutNotice(props: {
  readonly state: SignOutState;
  readonly name: string;
  readonly accountUrl: string;
}): JSX.Element | null {
  const t = useT();
  const { state, name, accountUrl } = props;
  if (state.kind === 'idle') {
    return null;
  }
  if (state.kind === 'failed') {
    return (
      <p className={styles['error']}>
        {t('features.devices.sign_out_failed', { name, reason: state.reason })}
      </p>
    );
  }
  return (
    <p className={styles['notice']}>
      <a className={styles['link']} href={accountUrl} rel="noopener noreferrer" target="_blank">
        {t('features.devices.sign_out_elsewhere')}
      </a>
    </p>
  );
}
