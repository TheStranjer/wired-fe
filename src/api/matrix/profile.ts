/**
 * `GET /_matrix/client/v3/profile/{userId}` (client-server API `profile.yaml`):
 * a user's global profile.
 */
import * as v from 'valibot';

import { joinPath } from './path';
import { type MatrixSession, matrixRequest } from './request';
import type { Result } from '../../lib/result';
import type { ApiError } from '../errors';

/** A user's profile; a field the user never set is null. */
export type MatrixProfile = {
  readonly displayName: string | null;
  /** An `mxc://` URI. */
  readonly avatarUrl: string | null;
};

/** The wire answer, mapped onto {@link MatrixProfile}; custom fields are dropped. */
const ProfileSchema: v.GenericSchema<unknown, MatrixProfile> = v.pipe(
  v.object({ displayname: v.optional(v.string()), avatar_url: v.optional(v.string()) }),
  v.transform((body) => ({
    displayName: body.displayname ?? null,
    avatarUrl: body.avatar_url ?? null,
  })),
);

/** Fetches a user's profile; a missing one is the `M_NOT_FOUND` error. */
export async function getProfile(
  session: MatrixSession,
  userId: string,
  signal?: AbortSignal,
): Promise<Result<MatrixProfile, ApiError>> {
  return await matrixRequest(session, {
    method: 'GET',
    path: joinPath('v3', 'profile', userId),
    schema: ProfileSchema,
    signal,
  });
}
