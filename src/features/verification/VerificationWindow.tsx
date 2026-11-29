/**
 * The verification window (WFE-399, decision 13): one device verification
 * session of a Matrix account, shown phase by phase by ./VerificationBody.
 * Focus moves into the window when it opens and again whenever the phase
 * changes, because the button that had it is gone by then; the window itself
 * takes it, so Tab reaches the buttons in order and Enter never answers by
 * accident. A session that is no longer known says so and offers Close.
 */

import { type JSX, useEffect, useRef } from 'react';

import { Actions } from './Actions';
import { useVerificationSession } from './useVerificationSession';
import { VerificationBody } from './VerificationBody';
import styles from './VerificationWindow.module.css';
import { useT } from '../../i18n/I18nProvider';
import { useAppDispatch, useAppState } from '../../state/StateContext';

/** The verification window of the session its ref names. */
export function VerificationWindow({ windowId }: { readonly windowId: string }): JSX.Element {
  const state = useAppState();
  const dispatch = useAppDispatch();
  const t = useT();
  const rootRef = useRef<HTMLElement>(null);
  const session = useVerificationSession(
    state.windows.windows.find((win) => win.id === windowId)?.ref.target ?? null,
  );
  const phase = session?.phase;
  useEffect(() => {
    rootRef.current?.focus();
  }, [phase]);
  const close = (): void => {
    dispatch({ type: 'windows', action: { type: 'close', id: windowId } });
  };
  return (
    <section
      ref={rootRef}
      tabIndex={-1}
      aria-label={t('features.verification.window_label')}
      className={styles['window']}
    >
      {session === undefined ? (
        <>
          <p className={styles['line']}>{t('features.verification.gone')}</p>
          <Actions buttons={[{ label: 'features.verification.close', onPress: close }]} />
        </>
      ) : (
        <VerificationBody session={session} close={close} />
      )}
    </section>
  );
}
