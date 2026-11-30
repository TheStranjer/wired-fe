/**
 * The sign-in a route that acts for an account waits on (WFE-168, WFE-356): the
 * account signed in to the request's instance is handed to {@link
 * SignInGateProps.renderSignedIn}; with none, the password login comes first, and
 * what the route asked for waits in its own props until the login succeeds.
 * The account that comes of the login joins the running session.
 */

import { useState } from 'react';
import type { JSX } from 'react';

import { accountAt, loginForAuthorize, requestOrigin } from './authorizeLogin';
import { appStores } from './stores';
import type { StoredAccount } from '../accounts/accountStore';
import { instanceChoices } from '../accounts/origin';
import { detectInstance } from '../capabilities/detect';
import { refreshingDetect } from '../capabilities/profileCache';
import { buildConfig } from '../config/config';
import { PasswordLoginForm } from '../features/authorize/PasswordLoginForm';
import type { LoginValues } from '../features/authorize/useLoginForm';
import { useAppDispatch } from '../state/StateContext';

/** What the gate needs: what closing means, and what to show once somebody is signed in. */
export type SignInGateProps = {
  readonly onClose: () => void;
  /** Dresses the login form, e.g. in an overlay; the form as it is when not given. */
  readonly renderForm?: (form: JSX.Element) => JSX.Element;
  /** What the route shows as the signed-in account. */
  readonly renderSignedIn: (account: StoredAccount) => JSX.Element;
};

/** The login form, then {@link SignInGateProps.renderSignedIn} as the account that signed in. */
export function SignInGate(props: SignInGateProps): JSX.Element {
  const dispatch = useAppDispatch();
  const [origin] = useState(() => requestOrigin(appStores().accounts, buildConfig.instances));
  const [account, setAccount] = useState(() => accountAt(appStores().accounts, origin));

  if (account !== null) {
    return props.renderSignedIn(account);
  }
  const login = async (values: LoginValues): ReturnType<typeof loginForAuthorize> => {
    const { accounts, apps, profiles } = appStores();
    const outcome = await loginForAuthorize(values, {
      dispatch,
      accounts,
      apps,
      instances: buildConfig.instances,
      origin,
      detect: refreshingDetect(profiles, detectInstance, () => Date.now()),
      now: () => new Date(),
    });
    if (outcome.kind === 'ok') {
      setAccount(outcome.account);
    }
    return outcome;
  };
  const form = (
    <PasswordLoginForm
      askInstance={origin === null}
      choices={instanceChoices(buildConfig.instances)}
      onClose={props.onClose}
      onSubmit={login}
    />
  );
  return props.renderForm === undefined ? form : props.renderForm(form);
}
