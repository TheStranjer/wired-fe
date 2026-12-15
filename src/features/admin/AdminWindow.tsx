/**
 * The admin window body (decision 29): the heading, then the sections of the
 * Connected settings, each change saved at once. More sections (the crawl
 * budgets, the status) slot in beside the two here.
 */
import type { JSX } from 'react';

import styles from './Admin.module.css';
import { ModeSection } from './ModeSection';
import { SwitchesSection } from './SwitchesSection';
import { useAdminConfig } from './useAdminConfig';
import type { AdminConfigState, SaveSetting } from './useAdminConfig';
import type { StoredAccount } from '../../accounts/accountStore';
import { useT } from '../../i18n/I18nProvider';
import { accountByKey } from '../../state/selectors';
import { useAppState } from '../../state/StateContext';

/** The sections of a server that answered, or the note that it has no Connected settings. */
function Sections(props: {
  readonly state: Extract<AdminConfigState, { readonly kind: 'ready' }>;
  readonly save: SaveSetting;
}): JSX.Element {
  const t = useT();
  const { config, saving, error } = props.state;
  if (config.connected === null) {
    return <p className={styles['notice']}>{t('features.admin.unsupported')}</p>;
  }
  return (
    <>
      <ModeSection connected={config.connected} saving={saving} save={props.save} />
      <SwitchesSection connected={config.connected} saving={saving} save={props.save} />
      {error === null ? null : (
        <p className={styles['error']} role="alert">
          {error}
        </p>
      )}
    </>
  );
}

/** What {@link account}'s server answered, in whichever state the read and the saves are. */
function Body({ account }: { readonly account: StoredAccount }): JSX.Element {
  const t = useT();
  const [state, save] = useAdminConfig(account);
  if (state.kind === 'loading') {
    return <p className={styles['notice']}>{t('features.admin.loading')}</p>;
  }
  if (state.kind === 'failed') {
    return (
      <p className={styles['error']} role="alert">
        {state.message}
      </p>
    );
  }
  return <Sections state={state} save={save} />;
}

/** The Connected settings of the account that owns window {@link windowId}. */
export function AdminWindow({ windowId }: { readonly windowId: string }): JSX.Element {
  const state = useAppState();
  const t = useT();
  const key = state.windows.windows.find((win) => win.id === windowId)?.ref.accountKey ?? null;
  const account = accountByKey(state, key);
  if (account === null) {
    return <p className={styles['notice']}>{t('features.admin.signed_out')}</p>;
  }
  return (
    <div className={styles['window']}>
      <h2 className={styles['title']}>{t('features.admin.title')}</h2>
      <Body account={account} />
    </div>
  );
}
