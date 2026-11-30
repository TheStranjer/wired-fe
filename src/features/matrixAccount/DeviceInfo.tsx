/**
 * One device of the account as the account screens show it (WFE-356): its name
 * and id, and when and from where it was last seen. Every part is plain text;
 * a device's name is chosen by whoever signed it in, so it is never HTML.
 */

import type { JSX } from 'react';

import styles from './MatrixAccountWindow.module.css';
import type { MatrixDevice } from '../../api/matrix/deviceList';
import { activeLocale } from '../../i18n/activeLocale';
import { formatDay } from '../../i18n/format';
import { useT } from '../../i18n/I18nProvider';
import type { Translate } from '../../i18n/messages';

/** When and from where {@link device} was last seen, in words. */
function seenText(t: Translate, device: MatrixDevice): string {
  if (device.lastSeenTs === null) {
    return t('features.matrix_account.never_seen');
  }
  const day = formatDay(activeLocale(), new Date(device.lastSeenTs));
  return device.lastSeenIp === null
    ? t('features.matrix_account.last_seen', { day })
    : t('features.matrix_account.last_seen_ip', { day, ip: device.lastSeenIp });
}

/** The two lines that describe {@link device}. */
export function DeviceInfo({ device }: { readonly device: MatrixDevice }): JSX.Element {
  const t = useT();
  const name = device.displayName ?? t('features.matrix_account.unnamed');
  return (
    <>
      <span>{t('features.matrix_account.device_line', { name, id: device.deviceId })}</span>
      <span className={styles['dim']}>{seenText(t, device)}</span>
    </>
  );
}
