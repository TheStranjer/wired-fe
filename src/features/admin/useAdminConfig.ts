/**
 * The Connected settings of one account's server as the admin window shows
 * them (decision 29): read when the window mounts, and every change saved at
 * once, one subkey at a time, with the answer replacing what is shown. A
 * refused change keeps the last good settings, so the controls snap back.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';

import type { StoredAccount } from '../../accounts/accountStore';
import type { AdminConnectedConfig, SettingValue } from '../../api/adminConfigWire';
import { getConnectedAdmin, setConnectedAdmin } from '../../api/endpoints/adminConfig';
import type { AdminConfigError } from '../../api/endpoints/adminConfig';
import { describeApiError } from '../../api/errors';
import { t } from '../../i18n/translate';

/** What the window shows: nothing yet, why there is nothing, or the settings and how the last save went. */
export type AdminConfigState =
  | { readonly kind: 'loading' }
  | { readonly kind: 'failed'; readonly message: string }
  | {
      readonly kind: 'ready';
      readonly config: AdminConnectedConfig;
      readonly saving: boolean;
      readonly error: string | null;
    };

/** Saves one subkey of `:wired` {@link key}. */
export type SaveSetting = (
  key: ':connected' | ':peer_crawl',
  subkey: string,
  value: SettingValue,
) => void;

/** The sentence for a failed call: the server's refusal, a key it lacks, a token without admin access, or the plain error. */
function describeFailure(error: AdminConfigError): string {
  if (error.kind === 'refused') {
    return t('features.admin.refused', { message: error.message });
  }
  if (error.kind === 'notAllowed') {
    return t('features.admin.not_allowed');
  }
  if (error.kind === 'http' && error.status === 403) {
    return t('features.admin.no_access');
  }
  return describeApiError(error);
}

/** The Connected settings of {@link account}'s server, and the function that saves one change. */
export function useAdminConfig(account: StoredAccount): readonly [AdminConfigState, SaveSetting] {
  const { origin, token } = account;
  const session = useMemo(() => ({ origin, token }), [origin, token]);
  const [config, setConfig] = useState<AdminConnectedConfig | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    void getConnectedAdmin(session).then((answer) => {
      if (answer.ok) {
        setConfig(answer.value);
      } else {
        setFailure(describeFailure(answer.error));
      }
    });
  }, [session]);
  const save = useCallback<SaveSetting>(
    (key, subkey, value) => {
      setSaving(true);
      setError(null);
      void setConnectedAdmin(session, { key, subkey, value }).then((answer) => {
        if (answer.ok) {
          setConfig(answer.value);
        } else {
          setError(describeFailure(answer.error));
        }
        setSaving(false);
      });
    },
    [session],
  );
  if (failure !== null) {
    return [{ kind: 'failed', message: failure }, save];
  }
  if (config === null) {
    return [{ kind: 'loading' }, save];
  }
  return [{ kind: 'ready', config, saving, error }, save];
}
