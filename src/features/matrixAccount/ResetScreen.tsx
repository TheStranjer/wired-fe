/**
 * The `org.matrix.cross_signing_reset` screen (WFE-356): a confirmation. On
 * confirm it asks wired-be to approve replacing the account's cross-signing
 * keys (`POST /api/v1/wired/matrix/cross_signing_reset`), which lets the
 * client that asked upload new ones for ten minutes, and sends the reader back
 * to that client. An account with two-factor auth types its code first.
 */

import { type JSX, useState } from 'react';

import styles from './MatrixAccountWindow.module.css';
import type { ScreenProps } from './screenProps';
import { approveCrossSigningReset } from '../../api/endpoints/crossSigningReset';
import { describeApiError } from '../../api/errors';
import { useT } from '../../i18n/I18nProvider';

/** How the approval went: not asked yet, done, or the reason it was refused. */
type Outcome =
  | { readonly kind: 'idle' }
  | { readonly kind: 'done' }
  | { readonly kind: 'failed'; readonly message: string };

/** The confirmation box of {@link props}'s account. */
export function ResetScreen(props: ScreenProps): JSX.Element {
  const t = useT();
  const [code, setCode] = useState('');
  const [outcome, setOutcome] = useState<Outcome>({ kind: 'idle' });
  const confirm = (): void => {
    const mfa = code.trim();
    void approveCrossSigningReset(props.api, mfa === '' ? null : mfa).then((result) => {
      setOutcome(
        result.ok ? { kind: 'done' } : { kind: 'failed', message: describeApiError(result.error) },
      );
    });
  };
  if (outcome.kind === 'done') {
    return (
      <p role="status" className={styles['line']}>
        {t('features.matrix_account.cross_signing_done')}
      </p>
    );
  }
  return (
    <>
      <p className={styles['line']}>{t('features.matrix_account.cross_signing_prompt')}</p>
      <label className={styles['label']}>
        {t('features.matrix_account.cross_signing_mfa')}
        <input
          className={styles['input']}
          autoComplete="one-time-code"
          value={code}
          onChange={(event) => {
            setCode(event.target.value);
          }}
        />
      </label>
      {outcome.kind === 'failed' ? (
        <p role="alert" className={styles['error']}>
          {outcome.message}
        </p>
      ) : null}
      <button type="button" className={styles['button']} onClick={confirm}>
        {t('features.matrix_account.cross_signing_confirm')}
      </button>
    </>
  );
}
