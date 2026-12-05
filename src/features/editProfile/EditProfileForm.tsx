/**
 * The edit-profile form: its inputs, Save and Revert, an hourglass while the
 * save is on its way and what came of it underneath.
 */

import type { JSX } from 'react';

import styles from './EditProfile.module.css';
import { ProfileInputs } from './ProfileInputs';
import { type ProfileForm, useProfileForm } from './useProfileForm';
import type { CredentialAccount } from '../../api/schemas/credentialAccount';
import type { ProfileLimits } from '../../api/schemas/profileLimits';
import { useT } from '../../i18n/I18nProvider';

/** The hourglass, the success line or the refusal. */
function Progress({ form }: { readonly form: ProfileForm }): JSX.Element | null {
  const { saving, outcome } = form;
  const t = useT();
  if (saving) {
    return (
      <p className={styles['notice']} role="status">
        <span aria-hidden="true">⌛ </span>
        {t('features.edit_profile.saving')}
      </p>
    );
  }
  if (outcome === null) {
    return null;
  }
  return outcome.kind === 'saved' ? (
    <p className={styles['notice']} role="status">
      {t('features.edit_profile.saved')}
    </p>
  ) : (
    <p className={styles['error']} role="alert">
      {outcome.message}
    </p>
  );
}

/** Save and Revert, both off while there is nothing to send. */
function Actions({ form }: { readonly form: ProfileForm }): JSX.Element {
  const t = useT();
  const idle = form.saving || !form.changed;
  return (
    <div className={styles['row']}>
      <button className={styles['button']} disabled={idle} type="submit">
        {t('features.edit_profile.save')}
      </button>
      <button className={styles['button']} disabled={idle} onClick={form.revert} type="button">
        {t('features.edit_profile.revert')}
      </button>
    </div>
  );
}

/** The form over a loaded profile. */
export function EditProfileForm(props: {
  readonly profile: CredentialAccount;
  readonly accountKey: string;
  readonly limits: ProfileLimits;
}): JSX.Element {
  const form = useProfileForm(props.profile, props.accountKey);
  const t = useT();
  return (
    <form
      aria-label={t('features.edit_profile.form_label')}
      className={styles['form']}
      onSubmit={(event) => {
        event.preventDefault();
        void form.submit();
      }}
    >
      <ProfileInputs form={form} limits={props.limits} />
      <Actions form={form} />
      <Progress form={form} />
    </form>
  );
}
