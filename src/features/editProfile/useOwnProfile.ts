/**
 * The load of one edit-profile window: the account's own profile with its
 * `source` block, fetched once through that account, an expired token
 * refreshed once. A window that closes first reports nothing.
 */

import { useEffect, useState } from 'react';

import { getOwnProfile } from '../../api/endpoints/profile';
import { describeApiError } from '../../api/errors';
import type { CredentialAccount } from '../../api/schemas/credentialAccount';
import { useRefreshDeps } from '../../state/RefreshContext';
import { withFreshToken } from '../../state/refreshSession';

/** Where the load stands. */
export type OwnProfileLoad =
  | { readonly kind: 'loading' }
  | { readonly kind: 'failed'; readonly message: string }
  | { readonly kind: 'ready'; readonly profile: CredentialAccount };

/** The profile of the account {@link accountKey} names, as it arrives. */
export function useOwnProfile(accountKey: string): OwnProfileLoad {
  const refresh = useRefreshDeps();
  const [load, setLoad] = useState<OwnProfileLoad>({ kind: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    const fetchProfile = async (): Promise<void> => {
      const result = await withFreshToken(
        refresh,
        accountKey,
        async (session) => await getOwnProfile(session, controller.signal),
      );
      if (!controller.signal.aborted) {
        setLoad(
          result.ok
            ? { kind: 'ready', profile: result.value }
            : { kind: 'failed', message: describeApiError(result.error) },
        );
      }
    };
    void fetchProfile();
    return () => {
      controller.abort();
    };
  }, [accountKey, refresh]);

  return load;
}
