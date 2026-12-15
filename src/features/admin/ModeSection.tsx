/**
 * The Connected mode as three choices (decision 29): off, passive or crawl.
 * Choosing one saves it at once; the choices are off while a save is out.
 */
import type { JSX } from 'react';

import styles from './Admin.module.css';
import type { SaveSetting } from './useAdminConfig';
import type { ConnectedAdmin, ConnectedMode } from '../../api/adminConfigWire';
import { useT } from '../../i18n/I18nProvider';
import { RadioFieldset } from '../../ui/RadioFieldset';

/** The modes, in the order the server lists them. */
const MODES: readonly ConnectedMode[] = ['off', 'passive', 'crawl'];

/** The mode choice, hidden where the server did not send the mode. */
export function ModeSection(props: {
  readonly connected: ConnectedAdmin;
  readonly saving: boolean;
  readonly save: SaveSetting;
}): JSX.Element | null {
  const t = useT();
  const { connected, saving, save } = props;
  if (connected.mode === null) {
    return null;
  }
  const labels: Record<ConnectedMode, string> = {
    off: t('features.admin.mode_off'),
    passive: t('features.admin.mode_passive'),
    crawl: t('features.admin.mode_crawl'),
  };
  return (
    <fieldset className={styles['section']} disabled={saving}>
      <RadioFieldset
        legend={t('features.admin.mode')}
        name="admin-mode"
        onChange={(value) => {
          // Compared, not cast: the radios only ever hand back one of the modes.
          for (const mode of MODES) {
            if (mode === value) {
              save(':connected', 'mode', mode);
            }
          }
        }}
        options={MODES.map((mode) => ({ value: mode, label: labels[mode] }))}
        value={connected.mode}
      />
    </fieldset>
  );
}
