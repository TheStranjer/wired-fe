/**
 * Every input of the edit-profile form, top to bottom, held still while a save
 * is on its way.
 */

import type { JSX } from 'react';

import { CountedField } from './CountedField';
import styles from './EditProfile.module.css';
import { FieldRows } from './FieldRows';
import { FlagBoxes } from './FlagBoxes';
import { ImagePicker } from './ImagePicker';
import type { ProfileForm } from './useProfileForm';
import type { ProfileLimits } from '../../api/schemas/profileLimits';
import { useT } from '../../i18n/I18nProvider';

/** What the inputs read from. */
type InputsProps = { readonly form: ProfileForm; readonly limits: ProfileLimits };

/** The avatar and header pickers. */
function Pictures({ form }: Pick<InputsProps, 'form'>): JSX.Element {
  const { draft, images, version, edit } = form;
  const t = useT();
  return (
    <>
      <ImagePicker
        current={images.avatar}
        file={draft.avatar}
        key={`avatar-${String(version)}`}
        label={t('features.edit_profile.avatar')}
        onPick={(avatar) => {
          edit({ avatar });
        }}
        previewLabel={t('features.edit_profile.avatar_preview')}
      />
      <ImagePicker
        current={images.header}
        file={draft.header}
        key={`header-${String(version)}`}
        label={t('features.edit_profile.header')}
        onPick={(header) => {
          edit({ header });
        }}
        previewLabel={t('features.edit_profile.header_preview')}
      />
    </>
  );
}

/** The inputs of {@link InputsProps.form}. */
export function ProfileInputs({ form, limits }: InputsProps): JSX.Element {
  const { draft, edit } = form;
  const t = useT();
  return (
    <fieldset className={styles['inputs']} disabled={form.saving}>
      <CountedField
        label={t('features.edit_profile.name')}
        limit={limits.displayNameLength}
        onChange={(displayName) => {
          edit({ displayName });
        }}
        value={draft.displayName}
      />
      <CountedField
        label={t('features.edit_profile.bio')}
        limit={limits.bioLength}
        multiline
        onChange={(note) => {
          edit({ note });
        }}
        value={draft.note}
      />
      <FieldRows
        fields={draft.fields}
        limits={limits}
        onChange={(fields) => {
          edit({ fields });
        }}
      />
      <Pictures form={form} />
      <FlagBoxes draft={draft} onChange={edit} />
    </fieldset>
  );
}
