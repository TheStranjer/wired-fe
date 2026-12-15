/**
 * The three Connected switches (decision 29): text embeddings, image
 * embeddings and learned ranking, a checkbox each with a line of help. A
 * switch the server did not send is left out. Toggling saves at once; the
 * boxes are off while a save is out.
 */
import { useId } from 'react';
import type { JSX } from 'react';

import styles from './Admin.module.css';
import type { SaveSetting } from './useAdminConfig';
import type { ConnectedAdmin } from '../../api/adminConfigWire';
import { useT } from '../../i18n/I18nProvider';

/** The switches of {@link ConnectedAdmin}. */
type Field = 'textEmbeddings' | 'imageEmbeddings' | 'learnedRanking';

/** One switch: where it is read, the subkey it is saved as, and its words. */
type Row = {
  readonly field: Field;
  readonly subkey: string;
  readonly label: string;
  readonly help: string;
};

/** One checkbox with the line of help that describes it. */
function Switch(props: {
  readonly row: Row;
  readonly on: boolean;
  readonly onToggle: () => void;
}): JSX.Element {
  const { row, on, onToggle } = props;
  const helpId = useId();
  return (
    <div>
      <label className={styles['choice']}>
        <input aria-describedby={helpId} checked={on} onChange={onToggle} type="checkbox" />
        {row.label}
      </label>
      <div className={styles['help']} id={helpId}>
        {row.help}
      </div>
    </div>
  );
}

/** The switch checkboxes of the settings the server sent. */
export function SwitchesSection(props: {
  readonly connected: ConnectedAdmin;
  readonly saving: boolean;
  readonly save: SaveSetting;
}): JSX.Element {
  const t = useT();
  const { connected, saving, save } = props;
  const rows: readonly Row[] = [
    {
      field: 'textEmbeddings',
      subkey: 'text_embeddings',
      label: t('features.admin.text_embeddings'),
      help: t('features.admin.text_embeddings_help'),
    },
    {
      field: 'imageEmbeddings',
      subkey: 'image_embeddings',
      label: t('features.admin.image_embeddings'),
      help: t('features.admin.image_embeddings_help'),
    },
    {
      field: 'learnedRanking',
      subkey: 'learned_ranking',
      label: t('features.admin.learned_ranking'),
      help: t('features.admin.learned_ranking_help'),
    },
  ];
  return (
    <fieldset className={styles['section']} disabled={saving}>
      <legend className={styles['legend']}>{t('features.admin.switches')}</legend>
      {rows.map((row) => {
        const on = connected[row.field];
        return on === null ? null : (
          <Switch
            key={row.field}
            on={on}
            onToggle={() => {
              save(':connected', row.subkey, !on);
            }}
            row={row}
          />
        );
      })}
    </fieldset>
  );
}
