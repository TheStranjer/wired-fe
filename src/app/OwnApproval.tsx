/**
 * WiredFE's own login request that asks for Matrix the signed-in account lacks
 * (WFE-407): approves it once with the account's token and lets the browser
 * follow the redirect, where the callback binds Matrix. When that fails, the
 * pending login is spent, the address bar is back at the root, one status line
 * says why and the overlay closes. Renders nothing.
 */

import { useEffect, useRef } from 'react';

import { navigateTo } from './navigate';
import { appStores } from './stores';
import type { StoredAccount } from '../accounts/accountStore';
import { clearPendingLogin } from '../accounts/pendingLogin';
import { approveOwn } from '../features/authorize/approveOwn';
import { printAction } from '../state/appState';
import { useAppDispatch } from '../state/StateContext';
import { STATUS_WINDOW_ID } from '../windows/model';

/** The own request {@link query} and the account that approves it. */
type ApprovalProps = {
  readonly account: StoredAccount;
  readonly query: Readonly<Record<string, string>>;
  readonly onClose: () => void;
};

/** Approve the request once, however often the parent renders. */
export function OwnApproval(props: ApprovalProps): null {
  const { account, query, onClose } = props;
  const dispatch = useAppDispatch();
  const startedRef = useRef(false);
  useEffect(() => {
    if (startedRef.current) {
      return;
    }
    startedRef.current = true;
    const session = { origin: account.origin, token: account.token };
    void approveOwn(session, query, navigateTo).then((failure) => {
      if (failure !== null) {
        clearPendingLogin(appStores().login);
        history.replaceState(null, '', window.location.pathname);
        dispatch(printAction(STATUS_WINDOW_ID, 'error', failure));
        onClose();
      }
    });
  }, [account, query, onClose, dispatch]);
  return null;
}
