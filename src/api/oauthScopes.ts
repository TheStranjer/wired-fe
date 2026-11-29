/**
 * The OAuth scope strings of a login (decision 8, decision 20): the base
 * scopes every login asks for, plus, for an instance with the `matrix`
 * capability, the two Matrix scopes of the Matrix 1.15 OAuth 2.0 API, one for
 * the client API and one naming the device the token belongs to.
 */
import { OAUTH_SCOPES } from './oauth';

/** The Matrix scope that grants the whole client-server API. */
const MATRIX_API_SCOPE = 'urn:matrix:client:api:*';

/** The prefix of the Matrix scope that names the token's device. */
const MATRIX_DEVICE_SCOPE = 'urn:matrix:client:device:';

/**
 * The scope string to register, authorize and exchange with: {@link OAUTH_SCOPES}
 * alone for a login without Matrix (no {@link deviceId}), else those followed
 * by the Matrix API scope and the device scope of {@link deviceId}.
 */
export function scopesFor(deviceId: string | null): string {
  if (deviceId === null) {
    return OAUTH_SCOPES;
  }
  return `${OAUTH_SCOPES} ${MATRIX_API_SCOPE} ${MATRIX_DEVICE_SCOPE}${deviceId}`;
}
