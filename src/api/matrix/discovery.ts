/**
 * Matrix discovery on an instance (client-server API `wellknown.yaml` and
 * `versions.yaml`): `GET <origin>/.well-known/matrix/client` names the
 * homeserver's base URL, `GET <baseUrl>/_matrix/client/versions` says which
 * spec versions it speaks. Both bodies are parsed with valibot; judging what
 * they say is the capability layer's business.
 */
import * as v from 'valibot';

import { matrixRequest } from './request';
import type { Result } from '../../lib/result';
import type { ApiError } from '../errors';
import { requestData } from '../http';

/** The discovery path queried on the instance origin. */
const WELL_KNOWN_PATH = '/.well-known/matrix/client';

/** The wire well-known, reduced to the homeserver's base URL. */
const WellKnownSchema: v.GenericSchema<unknown, string> = v.pipe(
  v.object({ 'm.homeserver': v.object({ base_url: v.string() }) }),
  v.transform((body) => body['m.homeserver'].base_url),
);

/** What a homeserver says about the spec it speaks. */
export type MatrixVersions = {
  readonly versions: readonly string[];
  readonly unstableFeatures: Readonly<Record<string, boolean>>;
};

/** The wire `versions` answer; `unstable_features` is optional in the spec. */
const VersionsSchema: v.GenericSchema<unknown, MatrixVersions> = v.pipe(
  v.object({
    versions: v.array(v.string()),
    unstable_features: v.optional(v.record(v.string(), v.boolean())),
  }),
  v.transform((body) => ({
    versions: body.versions,
    unstableFeatures: body.unstable_features ?? {},
  })),
);

/** Fetches the homeserver base URL the instance at {@link origin} publishes. */
export async function fetchMatrixBaseUrl(
  origin: string,
  signal?: AbortSignal,
): Promise<Result<string, ApiError>> {
  return await requestData({ origin, path: WELL_KNOWN_PATH, schema: WellKnownSchema, signal });
}

/** Fetches the spec versions and unstable features of the homeserver at {@link baseUrl}. */
export async function fetchMatrixVersions(
  baseUrl: string,
  signal?: AbortSignal,
): Promise<Result<MatrixVersions, ApiError>> {
  return await matrixRequest(
    { baseUrl, token: null },
    { method: 'GET', path: '/versions', schema: VersionsSchema, signal },
  );
}
