/**
 * The Connected weights endpoint of Wired (decision 28): `GET` reads how much
 * each signal counts for the signed-in user, `PUT` changes the keys it is
 * given and answers the whole object.
 */
import type { Result } from '../../lib/result';
import type { ApiError } from '../errors';
import {
  type ConnectedWeights,
  ConnectedWeightsSchema,
  type WeightName,
} from '../schemas/connectedWeights';
import { type ApiSession, sessionRequestData } from '../session';

/** The one path both calls use. */
const PATH = '/api/v1/wired/timelines/connected/weights';

/** The weights of {@link session}'s account. */
export async function getWeights(session: ApiSession): Promise<Result<ConnectedWeights, ApiError>> {
  return sessionRequestData(session, { path: PATH, schema: ConnectedWeightsSchema });
}

/** Changes what {@link patch} holds and answers the weights as they now are. */
export async function putWeights(
  session: ApiSession,
  patch: Readonly<Partial<Record<WeightName, number>>>,
): Promise<Result<ConnectedWeights, ApiError>> {
  return sessionRequestData(session, {
    path: PATH,
    method: 'PUT',
    json: patch,
    schema: ConnectedWeightsSchema,
  });
}
