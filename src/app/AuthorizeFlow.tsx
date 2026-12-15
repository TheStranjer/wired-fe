/**
 * One third-party app authorization request, start to finish (WFE-168): with
 * no account signed in to the request's instance the password login comes
 * first, and the request waits in this component's props until it succeeds;
 * then the authorization box takes over as that account. WiredFE's own login
 * request (WFE-177, `ownRequest.ts`) has no box: once signed in it just ends.
 */

import { useEffect, useMemo, useState } from 'react';
import type { JSX } from 'react';

import { accountAt, requestOrigin } from './authorizeLogin';
import { navigateTo } from './navigate';
import { isOwnRequest } from './ownRequest';
import { appStores } from './stores';
import { useAuthorizeLogin } from './useAuthorizeLogin';
import { heldScopes } from '../accounts/accountRole';
import type { StoredAccount } from '../accounts/accountStore';
import { instanceChoices } from '../accounts/origin';
import { clearPendingLogin } from '../accounts/pendingLogin';
import { buildConfig } from '../config/config';
import { AuthorizeBox } from '../features/authorize/AuthorizeBox';
import { PasswordLoginForm } from '../features/authorize/PasswordLoginForm';

/** The request being authorized and what closing it means. */
type FlowProps = {
  /** The query parameters of the app's authorization request. */
  readonly query: Readonly<Record<string, string>>;
  readonly onClose: () => void;
};

/** What the box needs on top of the request: the account, and what to do when its scopes fall short. */
type SignedInProps = FlowProps & {
  readonly account: StoredAccount;
  readonly onWiden: (intro: string) => void;
};

/** The authorization box, as the signed-in {@link account}. */
function SignedIn(props: SignedInProps): JSX.Element {
  const { account } = props;
  const session = useMemo(
    () => ({ origin: account.origin, token: account.token }),
    [account.origin, account.token],
  );
  const held = useMemo(() => heldScopes(account), [account]);
  return (
    <AuthorizeBox
      handle={account.handle}
      heldScopes={held}
      navigate={navigateTo}
      onClose={props.onClose}
      onWiden={props.onWiden}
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
function Resolved(props: SignedInProps): JSX.Element {
  const { apps, login } = appStores();
  const [own] = useState(() =>
    isOwnRequest(props.query, props.account.origin, {
      apps,
      login,
      page: window.location,
      now: new Date().getTime(),
    }),
  );
  return own ? (
    <OwnLogin onClose={props.onClose} />
  ) : (
    <SignedIn key={props.account.token} {...props} />
  );
}

/** The login, then the authorization of {@link props}.query. */
export function AuthorizeFlow(props: FlowProps): JSX.Element {
  const [origin] = useState(() => requestOrigin(appStores().accounts, buildConfig.instances));
  const [account, setAccount] = useState(() => accountAt(appStores().accounts, origin));
  // The sign-in again for wider scopes (WFE-518), with the line that explains it.
  const [widening, setWidening] = useState<string | null>(null);
  const login = useAuthorizeLogin(origin, (next) => {
    setAccount(next);
    setWidening(null);
  });

  if (account !== null && widening === null) {
    return <Resolved {...props} account={account} onWiden={setWidening} />;
  }
  return (
    <PasswordLoginForm
      askInstance={origin === null}
      choices={instanceChoices(buildConfig.instances)}
      {...(widening === null ? {} : { intro: widening })}
      onClose={props.onClose}
      onSubmit={async (values) => login(values, widening !== null)}
    />
  );
}
