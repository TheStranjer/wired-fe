/**
 * The Matrix account-management route of the shell (WFE-356): a Matrix client
 * sends the reader to `/matrix/account?action=<action>` on this origin (the
 * `account_management_uri` of wired-be's `auth_metadata`), startup turns that
 * into `#/matrix/account?...` (decision 4), and once startup is done — and on
 * every `hashchange` after — the hook takes the route out of the address bar
 * and opens the `matrixAccount` window of the account signed in to this
 * instance, a float unless the reader's settings place it elsewhere. With no
 * such account the login box comes first (./SignInGate), and the window opens
 * once it succeeds. Root renders what the hook hands back.
 */

import { useEffect, useState } from 'react';
import type { JSX } from 'react';

import { SignInGate } from './SignInGate';
import { useT } from '../i18n/I18nProvider';
import { type MatrixAccountRequest, parseMatrixAccountRoute } from '../lib/matrixAccountRoute';
import { devicesWindowOpen } from '../state/devicesWindow';
import { matrixAccountWindowOpen } from '../state/matrixAccountWindow';
import { resolvePlacement } from '../state/placement';
import { useAppDispatch, useAppState } from '../state/StateContext';
import { Overlay } from '../ui/Overlay';

/** The account-management action that lists the sessions, which the `devices` window shows (WFE-402). */
const SESSIONS_LIST = 'org.matrix.sessions_list';

/** Takes an account route out of the address bar and hands its request to {@link open}, when there is one. */
function openFromHash(open: (request: MatrixAccountRequest) => void): void {
  const request = parseMatrixAccountRoute(window.location.hash);
  if (request === null) {
    return;
  }
  history.replaceState(null, '', window.location.pathname + window.location.search);
  open(request);
}

/** Opens the window of {@link request} for the account {@link accountKey} as soon as it is mounted, then closes the route. */
function OpenWindow(props: {
  readonly accountKey: string;
  readonly request: MatrixAccountRequest;
  readonly onClose: () => void;
}): null {
  const { accountKey, request, onClose } = props;
  const dispatch = useAppDispatch();
  const settings = useAppState().settings;
  const sessions = request.action === SESSIONS_LIST;
  const placement = resolvePlacement(settings, sessions ? 'devices' : 'matrixAccount', null);
  useEffect(() => {
    dispatch({
      type: 'openPlaced',
      action: sessions
        ? devicesWindowOpen(accountKey)
        : matrixAccountWindowOpen(accountKey, request),
      placement,
    });
    onClose();
  }, [dispatch, accountKey, request, sessions, placement, onClose]);
  return null;
}

/** The login box over the shell while an account route waits for somebody to sign in, or null while nothing does. */
export function useMatrixAccountRoute(ready: boolean): JSX.Element | null {
  const [request, setRequest] = useState<MatrixAccountRequest | null>(null);
  const t = useT();

  useEffect(() => {
    if (!ready) {
      return undefined;
    }
    const run = (): void => {
      openFromHash(setRequest);
    };
    run();
    window.addEventListener('hashchange', run);
    return () => {
      window.removeEventListener('hashchange', run);
    };
  }, [ready]);

  if (request === null) {
    return null;
  }
  const close = (): void => {
    setRequest(null);
  };
  return (
    <SignInGate
      onClose={close}
      renderForm={(form) => (
        <Overlay label={t('app.matrix_account_sign_in')} onClose={close}>
          {form}
        </Overlay>
      )}
      renderSignedIn={(account) => (
        <OpenWindow accountKey={account.key} request={request} onClose={close} />
      )}
    />
  );
}
