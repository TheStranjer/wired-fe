/**
 * What the devices window says of one session (WFE-402): its name, the id the
 * commands take, whether it is this session, when it was last seen as a
 * relative time, and the machine's mark: verified or unverified, none while
 * the machine cannot say.
 */

import type { JSX } from 'react';

import type { DeviceEntry } from './deviceEntries';
import styles from './Devices.module.css';
import { formatAge } from '../../i18n/formatAge';
import { useLocale, useT } from '../../i18n/I18nProvider';
import { currentMoment } from '../../lib/time';

/** The verified mark of {@link verified}, or nothing while it is unknown. */
function Mark({ verified }: { readonly verified: boolean | null }): JSX.Element | null {
  const t = useT();
  if (verified === null) {
    return null;
  }
  return (
    <span className={verified ? styles['verified'] : styles['unverified']}>
      {t(verified ? 'features.devices.verified' : 'features.devices.unverified')}
    </span>
  );
}

/** The facts of {@link entry}. */
export function DeviceInfo({ entry }: { readonly entry: DeviceEntry }): JSX.Element {
  const t = useT();
  const locale = useLocale();
  const age =
    entry.lastSeen === null
      ? t('features.devices.never_seen')
      : t('features.devices.last_seen', {
          age: formatAge(locale, currentMoment().getTime(), entry.lastSeen),
        });
  return (
    <div className={styles['info']}>
      <span className={styles['name']}>{entry.name ?? t('features.devices.unnamed')}</span>
      {entry.current ? (
        <span className={styles['current']}>{t('features.devices.current')}</span>
      ) : null}
      <span className={styles['id']}>{entry.deviceId}</span>
      <span className={styles['seen']}>{age}</span>
      <Mark verified={entry.verified} />
    </div>
  );
}
