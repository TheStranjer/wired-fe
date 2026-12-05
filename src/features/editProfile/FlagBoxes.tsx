/**
 * The profile's checkboxes: locked, bot and, only where the server reports it,
 * discoverable.
 */

import type { JSX } from 'react';

import styles from './EditProfile.module.css';
import type { ProfileDraft } from './profileDraft';
import { useT } from '../../i18n/I18nProvider';

/** One labelled checkbox. */
function Box(props: {
  readonly label: string;
  readonly checked: boolean;
  readonly onChange: (checked: boolean) => void;
}): JSX.Element {
  return (
    <label className={styles['check']}>
      <input
        checked={props.checked}
        onChange={(event) => {
          props.onChange(event.target.checked);
        }}
        type="checkbox"
      />
      <span>{props.label}</span>
    </label>
  );
}

/** The checkboxes of {@link props.draft}. */
export function FlagBoxes(props: {
  readonly draft: ProfileDraft;
  readonly onChange: (patch: Partial<ProfileDraft>) => void;
}): JSX.Element {
  const { draft, onChange } = props;
  const t = useT();
  return (
    <div className={styles['field']}>
      <Box
        checked={draft.locked}
        label={t('features.edit_profile.locked')}
        onChange={(locked) => {
          onChange({ locked });
        }}
      />
      <Box
        checked={draft.bot}
        label={t('features.edit_profile.bot')}
        onChange={(bot) => {
          onChange({ bot });
        }}
      />
      {draft.discoverable === null ? undefined : (
        <Box
          checked={draft.discoverable}
          label={t('features.edit_profile.discoverable')}
          onChange={(discoverable) => {
            onChange({ discoverable });
          }}
        />
      )}
    </div>
  );
}
