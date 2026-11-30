/**
 * The banner of a session that is not verified (WFE-402): the account has
 * cross-signing keys this session does not hold (`needsVerification`, WFE-384),
 * so it cannot vouch for itself. "Verify this session" runs `/recovery`, which
 * opens the recovery window (WFE-392) where the recovery key restores them.
 */

import type { JSX } from 'react';

import styles from './Devices.module.css';
import { useT } from '../../i18n/I18nProvider';
import type { CrossSigningState } from '../../matrix/crypto/crossSigningStore';

/** The banner for an account in {@link state}; nothing unless it needs verification. */
export function Banner(props: {
  readonly state: CrossSigningState;
  readonly onVerify: () => void;
}): JSX.Element | null {
  const t = useT();
  if (props.state !== 'needsVerification') {
    return null;
  }
  return (
    <div className={styles['banner']} role="status">
      <span>{t('features.devices.banner')}</span>
      <button type="button" className={styles['button']} onClick={props.onVerify}>
        {t('features.devices.banner_verify')}
      </button>
    </div>
  );
}
