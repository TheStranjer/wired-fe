/**
 * The verify-this-device window (WFE-396, decision 13): the verification of
 * this device for one Matrix account, `{ kind: 'verifyDevice', accountKey,
 * target: null }`. It offers the recovery key and another device
 * (./VerifyDeviceBody). Focus moves into the window when it opens and again
 * whenever its stage changes, because the button that had it is gone by then.
 * A window with no account says so and offers Close.
 */

import { type JSX, type ReactNode, useEffect, useRef } from 'react';

import { Actions } from './Actions';
import { useVerifyDevice } from './useVerifyDevice';
import styles from './VerifyDevice.module.css';
import { VerifyDeviceBody } from './VerifyDeviceBody';
import { useT } from '../../i18n/I18nProvider';
import { useAppDispatch, useAppState } from '../../state/StateContext';

/** The window's frame: while its window is the focused one, it takes focus when it becomes so and when {@link props.stage} changes; an offer that opened in the background leaves focus alone (WFE-409). */
function Frame(props: {
  readonly stage: string;
  readonly windowId: string;
  readonly children: ReactNode;
}): JSX.Element {
  const t = useT();
  const rootRef = useRef<HTMLElement>(null);
  const focused = useAppState().windows.activeId === props.windowId;
  useEffect(() => {
    if (focused) {
      rootRef.current?.focus();
    }
  }, [props.stage, focused]);
  return (
    <section
      ref={rootRef}
      tabIndex={-1}
      aria-label={t('features.verify_device.window_label')}
      className={styles['window']}
    >
      {props.children}
    </section>
  );
}

/** The window {@link props.windowId} of {@link props.accountKey}'s verification. */
function Pane(props: {
  readonly accountKey: string;
  readonly windowId: string;
  readonly close: () => void;
}): JSX.Element {
  const verify = useVerifyDevice(props.accountKey, props.windowId);
  return (
    <Frame stage={verify.view.kind} windowId={props.windowId}>
      <VerifyDeviceBody verify={verify} close={props.close} />
    </Frame>
  );
}

/** The verify-this-device window of the window id it is given. */
export function VerifyDeviceWindow({ windowId }: { readonly windowId: string }): JSX.Element {
  const state = useAppState();
  const dispatch = useAppDispatch();
  const t = useT();
  const accountKey = state.windows.windows.find((win) => win.id === windowId)?.ref.accountKey;
  const close = (): void => {
    dispatch({ type: 'windows', action: { type: 'close', id: windowId } });
  };
  if (accountKey === undefined || accountKey === null) {
    return (
      <Frame stage="gone" windowId={windowId}>
        <p className={styles['line']}>{t('features.verify_device.gone')}</p>
        <Actions buttons={[{ label: 'features.verify_device.close', onPress: close }]} />
      </Frame>
    );
  }
  return <Pane accountKey={accountKey} windowId={windowId} close={close} />;
}
