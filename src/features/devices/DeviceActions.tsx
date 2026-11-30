/**
 * The buttons of one session in the devices window (WFE-402). Rename is on
 * every row. Verify is for another session not yet verified, and Sign out for
 * any other session: this one signs out and verifies from elsewhere. Each
 * button's name carries the session it acts on.
 */

import type { JSX } from 'react';

import type { DeviceEntry } from './deviceEntries';
import styles from './Devices.module.css';
import { useT } from '../../i18n/I18nProvider';

/** What the buttons do, and how the session they act on is called. */
export type ActionHandlers = {
  readonly entry: DeviceEntry;
  /** What the session is called in a button's name: its display name, else its id. */
  readonly name: string;
  readonly onRename: () => void;
  readonly onVerify: () => void;
  readonly onSignOut: () => void;
};

/** One button: {@link props.text} on screen, {@link props.label} as its accessible name. */
function Action(props: {
  readonly label: string;
  readonly text: string;
  readonly onPress: () => void;
}): JSX.Element {
  return (
    <button
      type="button"
      className={styles['button']}
      aria-label={props.label}
      onClick={props.onPress}
    >
      {props.text}
    </button>
  );
}

/** The buttons {@link ActionHandlers.entry} offers. */
export function DeviceActions(props: ActionHandlers): JSX.Element {
  const { entry, name } = props;
  const t = useT();
  return (
    <div className={styles['actions']}>
      <Action
        label={t('features.devices.rename_label', { name })}
        text={t('features.devices.rename')}
        onPress={props.onRename}
      />
      {entry.current || entry.verified === true ? null : (
        <Action
          label={t('features.devices.verify_label', { name })}
          text={t('features.devices.verify')}
          onPress={props.onVerify}
        />
      )}
      {entry.current ? null : (
        <Action
          label={t('features.devices.sign_out_label', { name })}
          text={t('features.devices.sign_out')}
          onPress={props.onSignOut}
        />
      )}
    </div>
  );
}
