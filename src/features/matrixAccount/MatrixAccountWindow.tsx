/**
 * The Matrix account window (WFE-356, decision 13): the page a Matrix client's
 * account-management link opens, `#/matrix/account?action=<action>`. It holds
 * one translated screen per action the homeserver advertises: the profile,
 * the list of devices, one device (to view or to end) and the cross-signing
 * reset confirmation. An action it does not know gets one line saying so; an
 * account with no Matrix identity gets one saying that.
 */

import type { JSX } from 'react';

import styles from './MatrixAccountWindow.module.css';
import { ProfileScreen } from './ProfileScreen';
import { ResetScreen } from './ResetScreen';
import type { ScreenProps } from './screenProps';
import { SessionScreen } from './SessionScreen';
import { SessionsScreen } from './SessionsScreen';
import { useScreenProps } from './useScreenProps';
import { useT } from '../../i18n/I18nProvider';
import type { MatrixAccountRequest } from '../../lib/matrixAccountRoute';
import { parseMatrixAccountTarget } from '../../state/matrixAccountWindow';
import { useAppState } from '../../state/StateContext';

/** The screen of {@link request}'s action, for the account {@link props} describes. */
function Screen(props: ScreenProps & { readonly request: MatrixAccountRequest }): JSX.Element {
  const t = useT();
  const { request } = props;
  switch (request.action) {
    case 'org.matrix.profile':
      return <ProfileScreen {...props} />;
    case 'org.matrix.sessions_list':
      return <SessionsScreen {...props} />;
    case 'org.matrix.session_view':
      return <SessionScreen {...props} ending={false} deviceId={request.deviceId} />;
    case 'org.matrix.session_end':
      return <SessionScreen {...props} ending deviceId={request.deviceId} />;
    case 'org.matrix.cross_signing_reset':
      return <ResetScreen {...props} />;
    default:
      return (
        <p className={styles['error']}>
          {t('features.matrix_account.unknown_action', { action: request.action })}
        </p>
      );
  }
}

/** The account window of the request its target holds. */
export function MatrixAccountWindow({ windowId }: { readonly windowId: string }): JSX.Element {
  const t = useT();
  const state = useAppState();
  const win = state.windows.windows.find((candidate) => candidate.id === windowId);
  const props = useScreenProps(win?.ref.accountKey ?? null);
  const request = parseMatrixAccountTarget(win?.ref.target ?? null);
  return (
    <section aria-label={t('features.matrix_account.window_label')} className={styles['window']}>
      {props === null ? (
        <p className={styles['error']}>{t('features.matrix_account.no_matrix')}</p>
      ) : (
        <Screen {...props} request={request} />
      )}
    </section>
  );
}
