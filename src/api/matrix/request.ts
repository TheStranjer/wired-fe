/**
 * The request core every Matrix endpoint module uses: {@link matrixRequest}
 * sends one call to `<baseUrl>/_matrix/client<path>` with the account's bearer
 * token and returns the schema-validated body or one {@link ApiError}. A failed
 * response with a standard error body becomes the `matrix` error (./error);
 * any other failure (a proxy's HTML page, an empty body, a 429 without
 * `errcode`) takes the same mapping as the fedi API (../response). It never
 * throws. Token refresh stays the caller's: run the call inside `withFreshToken`
 * and hand it the session built from the token it supplies.
 */
import type * as v from 'valibot';

import { parseMatrixError } from './error';
import { type Result, err, ok } from '../../lib/result';
import type { ApiError } from '../errors';
import { rejectionError } from '../failure';
import { toApiResponse } from '../response';
import { buildUrl } from '../url';

/** The path every client-server call lives under, in front of the version segment. */
const CLIENT_PREFIX = '/_matrix/client';

/** The path the content repository's upload lives under (`content-repo.yaml`). */
const MEDIA_PREFIX = '/_matrix/media';

/** An account's connection to its Matrix homeserver. */
export type MatrixSession = {
  /** The homeserver base URL (`caps.matrix.baseUrl`), without `/_matrix`. */
  readonly baseUrl: string;
  /** The account's access token, or null for a call that needs none. */
  readonly token: string | null;
};

/**
 * A session whose own `request` function sends the calls (`src/matrix/session`
 * binds one to an account), so a call it sends runs through the account's
 * token refresh instead of a fixed token.
 */
export type BoundMatrixSession = {
  /** The homeserver base URL, without `/_matrix`. */
  readonly baseUrl: string;
  /** Sends one call as the account. */
  readonly request: <T>(request: MatrixRequest<T>) => Promise<Result<T, ApiError>>;
};

/** Whatever {@link matrixRequest} can send a call through: a token, or a session that sends for itself. */
export type MatrixCaller = MatrixSession | BoundMatrixSession;

/** One Matrix call; see {@link matrixRequest}. */
export type MatrixRequest<T> = {
  readonly method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  /** The path after `/_matrix/client`, starting with the version, e.g. `/v3/account/whoami`. */
  readonly path: string;
  /** Send the call to `/_matrix/media` instead of `/_matrix/client`. */
  readonly media?: true;
  /** A request body of raw bytes, sent as is under the blob's own content type; wins over {@link MatrixRequest.body}. */
  readonly bytes?: Blob;
  /** A JSON request body. */
  readonly body?: unknown;
  /** A request body that is already JSON text, sent unchanged; wins over {@link MatrixRequest.body}. */
  readonly rawBody?: string;
  /** Query parameters; `undefined` values are skipped. */
  readonly query?: Readonly<Record<string, string | number | boolean | undefined>>;
  /** A signal that cancels the request, yielding the `aborted` error. */
  readonly signal?: AbortSignal | undefined;
  /** The schema the response body is validated against. */
  readonly schema: v.GenericSchema<unknown, T>;
};

/** The content type of the body: the bytes' own type, JSON for a JSON body, none without a body. */
function contentType<T>(request: MatrixRequest<T>): Record<string, string> {
  if (request.bytes !== undefined) {
    return {
      'Content-Type': request.bytes.type === '' ? 'application/octet-stream' : request.bytes.type,
    };
  }
  const json = request.body !== undefined || request.rawBody !== undefined;
  return json ? { 'Content-Type': 'application/json' } : {};
}

/** The request headers: JSON acceptance, bearer auth when there is a token, the body's content type. */
function headers<T>(session: MatrixSession, request: MatrixRequest<T>): Record<string, string> {
  return {
    Accept: 'application/json',
    ...(session.token === null ? {} : { Authorization: `Bearer ${session.token}` }),
    ...contentType(request),
  };
}

/** The `body` part of the fetch init: the bytes, else the raw text as is, else the JSON of `body`, else nothing. */
function bodyInit<T>(request: MatrixRequest<T>): { body?: string | Blob } {
  if (request.bytes !== undefined) {
    return { body: request.bytes };
  }
  if (request.rawBody !== undefined) {
    return { body: request.rawBody };
  }
  return request.body === undefined ? {} : { body: JSON.stringify(request.body) };
}

/** The fetch init of {@link request}, leaving out the parts it does not set. */
function init<T>(session: MatrixSession, request: MatrixRequest<T>): RequestInit {
  return {
    method: request.method,
    headers: headers(session, request),
    ...bodyInit(request),
    ...(request.signal === undefined ? {} : { signal: request.signal }),
  };
}

/** Sends the request; a rejection of `fetch()` becomes `aborted` or `network`. */
export async function send<T>(
  session: MatrixSession,
  request: MatrixRequest<T>,
): Promise<Result<Response, ApiError>> {
  const base = session.baseUrl.replace(/\/+$/u, '');
  const prefix = request.media === true ? MEDIA_PREFIX : CLIENT_PREFIX;
  const url = buildUrl(base, `${prefix}${request.path}`, request.query);
  try {
    return ok(await fetch(url, init(session, request)));
  } catch (error) {
    return err(rejectionError(error));
  }
}

/** Maps a response through the fedi API's mapping and keeps only the body of a success. */
async function finish<T>(
  response: Response,
  schema: v.GenericSchema<unknown, T>,
): Promise<Result<T, ApiError>> {
  const answer = await toApiResponse(response, schema);
  return answer.ok ? ok(answer.value.data) : answer;
}

/**
 * The failure of a non-2xx response: the `matrix` error when its body is a
 * standard error response, else the plain HTTP mapping of the same response.
 */
export async function failure<T>(
  response: Response,
  schema: v.GenericSchema<unknown, T>,
): Promise<Result<T, ApiError>> {
  let text: string;
  try {
    text = await response.text();
  } catch (error) {
    return err(rejectionError(error));
  }
  const error = parseMatrixError(text);
  if (error !== null) {
    return err({ kind: 'matrix', status: response.status, error });
  }
  const { status, statusText, headers: responseHeaders } = response;
  return await finish(new Response(text, { status, statusText, headers: responseHeaders }), schema);
}

/**
 * Sends {@link request} to the session's homeserver and returns the body
 * validated against its schema, or the {@link ApiError} explaining the failure.
 * A transport failure is `aborted` or `network`; a body that fails the schema is
 * `parse`; a Matrix error response is `matrix`. Never throws. A
 * {@link BoundMatrixSession} sends the call itself.
 */
export async function matrixRequest<T>(
  session: MatrixCaller,
  request: MatrixRequest<T>,
): Promise<Result<T, ApiError>> {
  if ('request' in session) {
    return await session.request(request);
  }
  const sent = await send(session, request);
  if (!sent.ok) {
    return sent;
  }
  return sent.value.ok
    ? await finish(sent.value, request.schema)
    : await failure(sent.value, request.schema);
}
