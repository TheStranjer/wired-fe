/**
 * The password login of an authorization request as a callback (WFE-168,
 * WFE-518): the plain login asks for the usual scopes, and signing in again
 * for a request that asked for more asks for the admin scopes, under the app
 * registered for them. An account that comes of it is handed to the caller.
 */
import { loginForAuthorize } from './authorizeLogin';
import { appStores } from './stores';
import { WIDER_LOGIN_SCOPES } from '../accounts/accountRole';
import type { StoredAccount } from '../accounts/accountStore';
import { detectInstance } from '../capabilities/detect';
import { refreshingDetect } from '../capabilities/profileCache';
import { buildConfig } from '../config/config';
import type { LoginValues } from '../features/authorize/useLoginForm';
import { useAppDispatch } from '../state/StateContext';

/**
 * A login for {@link origin}: `login(values, true)` asks for {@link WIDER_LOGIN_SCOPES}.
 * {@link onAccount} gets the account a successful login produced.
 */
export function useAuthorizeLogin(
  origin: string | null,
  onAccount: (account: StoredAccount) => void,
): (values: LoginValues, wider: boolean) => ReturnType<typeof loginForAuthorize> {
  const dispatch = useAppDispatch();
  return async (values, wider) => {
    const { accounts, apps, profiles } = appStores();
    const outcome = await loginForAuthorize(values, {
      dispatch,
      accounts,
      apps,
      instances: buildConfig.instances,
      origin,
      detect: refreshingDetect(profiles, detectInstance, () => Date.now()),
      now: () => new Date(),
      ...(wider ? { scopes: WIDER_LOGIN_SCOPES } : {}),
    });
    if (outcome.kind === 'ok') {
      onAccount(outcome.account);
    }
    return outcome;
  };
}
