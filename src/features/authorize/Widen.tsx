/**
 * What the authorization box shows when the session's scopes do not cover the
 * request (WFE-518): a way to sign in again with wider scopes, or the plain
 * fact that the request cannot be granted at all.
 */
import type { JSX } from 'react';

import styles from './AuthorizeBox.module.css';
import { Closing, TextButton } from './Buttons';
import type { Phase } from './useAuthorize';
import { useT } from '../../i18n/I18nProvider';

/** The phase this view is for. */
type WidenPhase = Extract<Phase, { readonly kind: 'widen' }>;

/** The session's scopes fall short of the request: offer a wider sign-in, or say it cannot be had. */
export function Widen(props: {
  readonly phase: WidenPhase;
  /** Start the wider sign-in, saying why on its form. */
  readonly onWiden: (intro: string) => void;
  readonly onClose: () => void;
}): JSX.Element {
  const { phase, onClose } = props;
  const t = useT();
  const name = phase.info.app.name;
  if (!phase.canWiden) {
    const scopes = phase.missing.join(' ');
    return (
      <Closing
        onClose={onClose}
        role="alert"
        text={t('features.authorize.scopes_unavailable', { name, scopes })}
      />
    );
  }
  const intro = t('features.authorize.needs_wider_sign_in', {
    name,
    scopes: phase.missing.join(' '),
  });
  return (
    <>
      <p className={styles['line']} role="status">
        {intro}
      </p>
      <div className={styles['actions']}>
        <TextButton
          label={t('features.authorize.sign_in_again_button')}
          onClick={() => {
            props.onWiden(intro);
          }}
        />
        <TextButton
          label={t('features.authorize.cancel_button')}
          onClick={() => {
            onClose();
          }}
        />
      </div>
    </>
  );
}
