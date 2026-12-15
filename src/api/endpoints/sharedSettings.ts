/**
 * The shared `wired` settings store (decision 17): `GET` and `PATCH`
 * `/api/v1/pleroma/settings/wired`, the object Wired Droid and WiredFE both
 * use. It holds Droid's keys too, so WiredFE only ever PATCHes the one key it
 * changes: never a PUT, and never the whole object sent back. Failures are
 * typed as the settings store's are.
 */
import { type SettingsStoreError, classifySettingsError } from './settingsStore';
import { type Result, err } from '../../lib/result';
import type { ApiError } from '../errors';
import {
  type DefaultTimeline,
  type SharedSettings,
  SharedSettingsSchema,
} from '../schemas/sharedSettings';
import { type ApiSession, sessionRequestData } from '../session';

/** The one path both calls use. */
const PATH = '/api/v1/pleroma/settings/wired';

/** {@link result} with a failure told apart as the settings store's are. */
function classified(
  result: Result<SharedSettings, ApiError>,
): Result<SharedSettings, SettingsStoreError> {
  return result.ok ? result : err(classifySettingsError(result.error));
}

/** Reads what WiredFE knows of the shared settings of {@link session}'s account. */
export async function getSharedSettings(
  session: ApiSession,
): Promise<Result<SharedSettings, SettingsStoreError>> {
  return classified(
    await sessionRequestData(session, { path: PATH, schema: SharedSettingsSchema }),
  );
}

/** Saves {@link value} as the default timeline, leaving every other key as it is. */
export async function patchDefaultTimeline(
  session: ApiSession,
  value: DefaultTimeline,
): Promise<Result<SharedSettings, SettingsStoreError>> {
  return classified(
    await sessionRequestData(session, {
      path: PATH,
      method: 'PATCH',
      json: { default_timeline: value },
      schema: SharedSettingsSchema,
    }),
  );
}
