/**
 * The Connected preferences endpoint of Wired (decision 28): `GET` reads the
 * signed-in user's consent and language filter, `PUT` changes the keys it is
 * given and answers the whole object.
 */
import type { Result } from '../../lib/result';
import type { ApiError } from '../errors';
import {
  type ChosenConsent,
  type ConnectedPreferences,
  ConnectedPreferencesSchema,
} from '../schemas/connectedPreferences';
import { type ApiSession, sessionRequestData } from '../session';

/** The one path both calls use. */
const PATH = '/api/v1/wired/timelines/connected/preferences';

/** What a change sends; a key left out is left alone. */
export type PreferencesPatch = {
  readonly consent?: ChosenConsent;
  readonly languageFilter?: {
    readonly enabled?: boolean;
    readonly languages?: readonly string[];
  };
};

/** The snake_case PUT body of {@link patch}, holding only the keys it has. */
function bodyOf({ consent, languageFilter }: PreferencesPatch): Record<string, unknown> {
  return {
    ...(consent === undefined ? {} : { consent }),
    ...(languageFilter === undefined ? {} : { language_filter: languageFilter }),
  };
}

/** The Connected preferences of {@link session}'s account. */
export async function getPreferences(
  session: ApiSession,
): Promise<Result<ConnectedPreferences, ApiError>> {
  return sessionRequestData(session, { path: PATH, schema: ConnectedPreferencesSchema });
}

/** Changes what {@link patch} holds and answers the preferences as they now are. */
export async function putPreferences(
  session: ApiSession,
  patch: PreferencesPatch,
): Promise<Result<ConnectedPreferences, ApiError>> {
  return sessionRequestData(session, {
    path: PATH,
    method: 'PUT',
    json: bodyOf(patch),
    schema: ConnectedPreferencesSchema,
  });
}
