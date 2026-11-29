/**
 * The profile of a Matrix user for a whois window (WFE-379):
 * `GET /v3/profile/{userId}` through the window's account, fetched once per
 * user and aborted with the window. A user the homeserver does not know, or a
 * refusal, is a failure message for the window to show beside what the room
 * state already tells.
 */

import { useEffect, useState } from 'react';

import { describeApiError } from '../../api/errors';
import { type MatrixProfile, getProfile } from '../../api/matrix/profile';
import { t } from '../../i18n/translate';
import { matrixMediaSession } from '../../state/roomWindow';
import { useAppState } from '../../state/StateContext';

/** What the fetch has brought so far: the profile, or why there is none; both null while it is on its way. */
type Loaded = { readonly profile: MatrixProfile | null; readonly failure: string | null };

/** The profile of {@link userId} as {@link accountKey}'s homeserver has it. */
export function useMatrixProfile(accountKey: string | null, userId: string): Loaded {
  const session = matrixMediaSession(useAppState(), accountKey);
  const baseUrl = session?.baseUrl ?? null;
  const token = session?.token ?? null;
  const [loaded, setLoaded] = useState<Loaded>({ profile: null, failure: null });

  useEffect(() => {
    if (baseUrl === null) {
      return;
    }
    const controller = new AbortController();
    void getProfile({ baseUrl, token }, userId, controller.signal).then((result) => {
      if (!controller.signal.aborted) {
        setLoaded(
          result.ok
            ? { profile: result.value, failure: null }
            : { profile: null, failure: describeApiError(result.error) },
        );
      }
    });
    return () => {
      controller.abort();
    };
  }, [baseUrl, token, userId]);

  return baseUrl === null ? { profile: null, failure: t('features.profile.no_session') } : loaded;
}
