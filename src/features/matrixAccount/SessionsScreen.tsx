/**
 * The `org.matrix.sessions_list` screen (WFE-356): the devices of the account,
 * from `GET /_matrix/client/v3/devices`.
 */

import { type JSX, useCallback } from 'react';

import { DeviceInfo } from './DeviceInfo';
import styles from './MatrixAccountWindow.module.css';
import type { ScreenProps } from './screenProps';
import { useLoaded } from './useLoaded';
import { fetchDevices } from '../../api/matrix/deviceList';
import { useT } from '../../i18n/I18nProvider';

/** The list of devices of {@link props}'s account. */
export function SessionsScreen(props: ScreenProps): JSX.Element {
  const t = useT();
  const { matrix } = props;
  const load = useCallback(
    async (signal: AbortSignal) => await fetchDevices(matrix, signal),
    [matrix],
  );
  const loaded = useLoaded(load);
  if (loaded.status === 'loading') {
    return <p className={styles['line']}>{t('features.matrix_account.loading')}</p>;
  }
  if (loaded.status === 'failed') {
    return <p className={styles['error']}>{loaded.message}</p>;
  }
  if (loaded.value.length === 0) {
    return <p className={styles['line']}>{t('features.matrix_account.no_devices')}</p>;
  }
  return (
    <>
      <p className={styles['line']}>{t('features.matrix_account.sessions_heading')}</p>
      <ul className={styles['devices']}>
        {loaded.value.map((device) => (
          <li key={device.deviceId} className={styles['device']}>
            <DeviceInfo device={device} />
          </li>
        ))}
      </ul>
    </>
  );
}
