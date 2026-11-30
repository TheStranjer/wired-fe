/**
 * The `org.matrix.session_view` and `org.matrix.session_end` screens (WFE-356):
 * one device of the account, from `GET /_matrix/client/v3/devices/{id}`, and a
 * button that signs it out with `DELETE /_matrix/client/v3/devices/{id}`. The
 * end screen asks the question first; both end the same way. A link that names
 * no device says so.
 */

import { type JSX, useCallback, useState } from 'react';

import { DeviceInfo } from './DeviceInfo';
import styles from './MatrixAccountWindow.module.css';
import type { ScreenProps } from './screenProps';
import { useLoaded } from './useLoaded';
import { describeApiError } from '../../api/errors';
import { fetchDevice, removeDevice } from '../../api/matrix/deviceList';
import { useT } from '../../i18n/I18nProvider';

/** What this screen is for and which device it is about. */
type SessionProps = ScreenProps & {
  /** Whether the link asked to end the device, not only to show it. */
  readonly ending: boolean;
  readonly deviceId: string;
};

/** How signing the device out went: not tried yet, done, or the reason it failed. */
type Outcome =
  | { readonly kind: 'idle' }
  | { readonly kind: 'done' }
  | { readonly kind: 'failed'; readonly message: string };

/** The button that signs {@link props}'s device out, and the line that says how it went. */
function EndButton(props: SessionProps): JSX.Element {
  const t = useT();
  const [outcome, setOutcome] = useState<Outcome>({ kind: 'idle' });
  const end = (): void => {
    void removeDevice(props.matrix, props.deviceId).then((result) => {
      setOutcome(
        result.ok ? { kind: 'done' } : { kind: 'failed', message: describeApiError(result.error) },
      );
    });
  };
  if (outcome.kind === 'done') {
    return (
      <p role="status" className={styles['line']}>
        {t('features.matrix_account.ended', { id: props.deviceId })}
      </p>
    );
  }
  return (
    <>
      {outcome.kind === 'failed' ? (
        <p role="alert" className={styles['error']}>
          {outcome.message}
        </p>
      ) : null}
      <button type="button" className={styles['button']} onClick={end}>
        {t('features.matrix_account.end')}
      </button>
    </>
  );
}

/** The device {@link props}.deviceId and what can be done to it. */
function Device(props: SessionProps): JSX.Element {
  const t = useT();
  const { matrix, deviceId } = props;
  const load = useCallback(
    async (signal: AbortSignal) => await fetchDevice(matrix, deviceId, signal),
    [matrix, deviceId],
  );
  const loaded = useLoaded(load);
  if (loaded.status === 'loading') {
    return <p className={styles['line']}>{t('features.matrix_account.loading')}</p>;
  }
  if (loaded.status === 'failed') {
    return <p className={styles['error']}>{loaded.message}</p>;
  }
  return (
    <>
      <p className={styles['device']}>
        <DeviceInfo device={loaded.value} />
      </p>
      {props.ending ? (
        <p className={styles['line']}>{t('features.matrix_account.end_prompt')}</p>
      ) : null}
      <EndButton {...props} />
    </>
  );
}

/** The screen of one device; {@link props}.deviceId is null when the link named none. */
export function SessionScreen(
  props: ScreenProps & { readonly ending: boolean; readonly deviceId: string | null },
): JSX.Element {
  const t = useT();
  const { deviceId } = props;
  if (deviceId === null) {
    return <p className={styles['error']}>{t('features.matrix_account.no_device')}</p>;
  }
  return <Device key={deviceId} {...props} deviceId={deviceId} />;
}
