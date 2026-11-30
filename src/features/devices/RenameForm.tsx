/**
 * The inline rename of one session (WFE-402): a text field with Save and
 * Cancel. Save sends the new display name (./useRename); a refusal is said
 * under the field and leaves it open for another try.
 */

import { type JSX, useEffect, useRef, useState } from 'react';

import type { DeviceEntry } from './deviceEntries';
import styles from './Devices.module.css';
import { useRename } from './useRename';
import type { MatrixSession } from '../../api/matrix/request';
import { useT } from '../../i18n/I18nProvider';

/** What the form needs: the session to rename, how to reach the homeserver, and what to do when it closes. */
type Props = {
  readonly entry: DeviceEntry;
  readonly session: MatrixSession;
  /** Called when the form closes: true when the name was changed. */
  readonly onClose: (renamed: boolean) => void;
};

/** The rename form of {@link Props.entry}. */
export function RenameForm({ entry, session, onClose }: Props): JSX.Element {
  const t = useT();
  const fieldRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(entry.name ?? '');
  const label = entry.name ?? entry.deviceId;
  const { save, failure } = useRename(
    {
      entry,
      session,
      label,
      onRenamed: () => {
        onClose(true);
      },
    },
    name,
  );

  useEffect(() => {
    fieldRef.current?.focus();
  }, []);

  return (
    <form className={styles['rename']} onSubmit={save}>
      <input
        ref={fieldRef}
        className={styles['field']}
        aria-label={t('features.devices.rename_field', { name: label })}
        value={name}
        onChange={(event) => {
          setName(event.target.value);
        }}
      />
      <button type="submit" className={styles['button']}>
        {t('features.devices.save')}
      </button>
      <button
        type="button"
        className={styles['button']}
        onClick={() => {
          onClose(false);
        }}
      >
        {t('features.devices.cancel')}
      </button>
      {failure === null ? null : <p className={styles['error']}>{failure}</p>}
    </form>
  );
}
