/**
 * The recovery window (WFE-392, decision 13): the recovery of one Matrix
 * account, `{ kind: 'recovery', accountKey, target: null }`. It says whether
 * the account has secret storage and, when it has none, sets it up and shows
 * the recovery key once (./RecoveryBody). Focus moves into the window when it
 * opens and again whenever its stage changes, because the button that had it is
 * gone by then. A window with no account says so and offers Close.
 */

import { type JSX, type ReactNode, useEffect, useRef } from 'react';

import { Actions } from './Actions';
import styles from './Recovery.module.css';
import { RecoveryBody } from './RecoveryBody';
import { useRecovery } from './useRecovery';
import { useT } from '../../i18n/I18nProvider';
import { useAppDispatch, useAppState } from '../../state/StateContext';

/** The window's frame: it takes focus when {@link props.stage} changes. */
function Frame(props: { readonly stage: string; readonly children: ReactNode }): JSX.Element {
  const t = useT();
  const rootRef = useRef<HTMLElement>(null);
  useEffect(() => {
    rootRef.current?.focus();
  }, [props.stage]);
  return (
    <section
      ref={rootRef}
      tabIndex={-1}
      aria-label={t('features.recovery.window_label')}
      className={styles['window']}
    >
      {props.children}
    </section>
  );
}

/** The window of {@link props.accountKey}'s recovery. */
function Pane(props: { readonly accountKey: string; readonly close: () => void }): JSX.Element {
  const recovery = useRecovery(props.accountKey);
  return (
    <Frame stage={recovery.view.kind}>
      <RecoveryBody recovery={recovery} close={props.close} />
    </Frame>
  );
}

/** The recovery window of the window id it is given. */
export function RecoveryWindow({ windowId }: { readonly windowId: string }): JSX.Element {
  const state = useAppState();
  const dispatch = useAppDispatch();
  const t = useT();
  const accountKey = state.windows.windows.find((win) => win.id === windowId)?.ref.accountKey;
  const close = (): void => {
    dispatch({ type: 'windows', action: { type: 'close', id: windowId } });
  };
  if (accountKey === undefined || accountKey === null) {
    return (
      <Frame stage="gone">
        <p className={styles['line']}>{t('features.recovery.gone')}</p>
        <Actions buttons={[{ label: 'features.recovery.close', onPress: close }]} />
      </Frame>
    );
  }
  return <Pane accountKey={accountKey} close={close} />;
}
