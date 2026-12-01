/**
 * One third-party app authorization request, start to finish (WFE-168): with
 * no account signed in to the request's instance the password login comes
 * first (./SignInGate), and the request waits in this component's props until
 * it succeeds; then the authorization box takes over as that account. WiredFE's
 * own login request (WFE-177, `ownRequest.ts`) has no box: once signed in it
 * just ends, unless it asks for Matrix the account lacks (WFE-407,
 * `asksNewMatrix.ts`), when it is approved with the account's token.
 */

import { useEffect, useMemo, useState } from 'react';
import type { JSX } from 'react';

import { asksNewMatrix } from './asksNewMatrix';
import { navigateTo } from './navigate';
import { OwnApproval } from './OwnApproval';
import { isOwnRequest } from './ownRequest';
import { SignInGate } from './SignInGate';
import { appStores } from './stores';
import type { StoredAccount } from '../accounts/accountStore';
import { clearPendingLogin, readPendingLogin } from '../accounts/pendingLogin';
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

/** What the request is: another app's, WiredFE's own, or its own asking for Matrix the account lacks (WFE-407). */
type Kind = 'other' | 'own' | 'ownMatrix';

/** Tell {@link Kind} of the request apart, once. */
function kindOf(query: FlowProps['query'], account: StoredAccount): Kind {
  const { apps, login } = appStores();
  const now = new Date().getTime();
  if (!isOwnRequest(query, account.origin, { apps, login, page: window.location, now })) {
    return 'other';
  }
  return asksNewMatrix(query, account, readPendingLogin(login, now)) ? 'ownMatrix' : 'own';
}

/** The consent box for another app's request; none for WiredFE's own login (WFE-177). */
function Resolved(props: FlowProps & { readonly account: StoredAccount }): JSX.Element {
  const [kind] = useState(() => kindOf(props.query, props.account));
  switch (kind) {
    case 'other':
      return <SignedIn {...props} />;
    case 'own':
      return <OwnLogin onClose={props.onClose} />;
    case 'ownMatrix':
      return <OwnApproval {...props} />;
  }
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
