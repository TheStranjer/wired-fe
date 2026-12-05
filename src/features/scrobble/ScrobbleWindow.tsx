/**
 * The scrobble window: the form of the window's account over the lines the
 * window was told, such as what is now playing.
 */

import type { JSX } from 'react';

import styles from './Scrobble.module.css';
import { ScrobbleForm } from './ScrobbleForm';
import { useT } from '../../i18n/I18nProvider';
import { accountByKey } from '../../state/selectors';
import { useAppState } from '../../state/StateContext';
import { BufferView } from '../../views/BufferView';

/** The form and messages of scrobble window {@link windowId}. */
export function ScrobbleWindow({ windowId }: { readonly windowId: string }): JSX.Element {
  const state = useAppState();
  const t = useT();
  const key = state.windows.windows.find((win) => win.id === windowId)?.ref.accountKey ?? null;
  const account = accountByKey(state, key);
  if (account === null) {
    return <p className={styles['notice']}>{t('features.scrobble.signed_out')}</p>;
  }
  return (
    <div className={styles['window']}>
      <ScrobbleForm account={account} windowId={windowId} />
      <div className={styles['messages']}>
        <BufferView label={t('features.scrobble.log_label')} windowId={windowId} />
      </div>
    </div>
  );
}
