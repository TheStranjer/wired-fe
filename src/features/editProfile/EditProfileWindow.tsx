/**
 * The edit-profile window: loads the window account's own profile and shows
 * its form, held to the limits of that account's instance.
 */

import type { JSX } from 'react';

import styles from './EditProfile.module.css';
import { EditProfileForm } from './EditProfileForm';
import { useOwnProfile } from './useOwnProfile';
import { profileLimitsOf } from '../../capabilities/profileLimits';
import { useT } from '../../i18n/I18nProvider';
import { accountByKey, capabilitiesFor } from '../../state/selectors';
import { useAppState } from '../../state/StateContext';

/** The form of one signed-in account, once its profile has arrived. */
function OwnProfile({ accountKey }: { readonly accountKey: string }): JSX.Element {
  const load = useOwnProfile(accountKey);
  const limits = profileLimitsOf(capabilitiesFor(useAppState(), accountKey));
  const t = useT();
  if (load.kind === 'loading') {
    return (
      <p className={styles['notice']} role="status">
        {t('features.edit_profile.loading')}
      </p>
    );
  }
  if (load.kind === 'failed') {
    return (
      <p className={styles['error']} role="alert">
        {load.message}
      </p>
    );
  }
  return <EditProfileForm accountKey={accountKey} limits={limits} profile={load.profile} />;
}

/** The editor of the account window {@link windowId} belongs to. */
export function EditProfileWindow({ windowId }: { readonly windowId: string }): JSX.Element {
  const state = useAppState();
  const t = useT();
  const key = state.windows.windows.find((win) => win.id === windowId)?.ref.accountKey ?? null;
  const account = accountByKey(state, key);
  return account === null ? (
    <p className={styles['notice']}>{t('features.edit_profile.signed_out')}</p>
  ) : (
    <OwnProfile accountKey={account.key} key={account.key} />
  );
}
