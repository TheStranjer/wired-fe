/**
 * One third-party app authorization request, start to finish (WFE-168): with
 * no account signed in to the request's instance the password login comes
 * first (./SignInGate), and the request waits in this component's props until
 * it succeeds; then the authorization box takes over as that account. WiredFE's
 * own login request (WFE-177, `ownRequest.ts`) has no box: once signed in it
 * just ends.
 */

import { useEffect, useMemo, useState } from 'react';
import type { JSX } from 'react';

import { navigateTo } from './navigate';
import { isOwnRequest } from './ownRequest';
import { SignInGate } from './SignInGate';
import { appStores } from './stores';
import type { StoredAccount } from '../accounts/accountStore';
import { clearPendingLogin } from '../accounts/pendingLogin';
import { AuthorizeBox } from '../features/authorize/AuthorizeBox';

/** The request being authorized and what closing it means. */
type FlowProps = {
  /** The query parameters of the app's authorization request. */
  readonly query: Readonly<Record<string, string>>;
  readonly onClose: () => void;
};

/** The authorization box, as the signed-in {@link account}. */
function SignedIn(props: FlowProps & { readonly account: StoredAccount }): JSX.Element {
  const { account } = props;
  const session = useMemo(
    () => ({ origin: account.origin, token: account.token }),
    [account.origin, account.token],
  );
  return (
    <AuthorizeBox
      handle={account.handle}
      navigate={navigateTo}
      onClose={props.onClose}
      query={props.query}
      session={session}
    />
  );
}

/** WiredFE's own login, finished: the pending login is spent, the address bar is back at the root and the overlay closes. */
function OwnLogin(props: { readonly onClose: () => void }): null {
  const { onClose } = props;
  useEffect(() => {
    clearPendingLogin(appStores().login);
    history.replaceState(null, '', window.location.pathname);
    onClose();
  }, [onClose]);
  return null;
}

/** The consent box for another app's request; none for WiredFE's own login (WFE-177). */
function Resolved(props: FlowProps & { readonly account: StoredAccount }): JSX.Element {
  const { apps, login } = appStores();
  const [own] = useState(() =>
    isOwnRequest(props.query, props.account.origin, {
      apps,
      login,
      page: window.location,
      now: new Date().getTime(),
    }),
  );
  return own ? <OwnLogin onClose={props.onClose} /> : <SignedIn {...props} />;
}

/** The login, then the authorization of {@link props}.query. */
export function AuthorizeFlow(props: FlowProps): JSX.Element {
  return (
    <SignInGate
      onClose={props.onClose}
      renderSignedIn={(account) => <Resolved {...props} account={account} />}
    />
  );
}
