/**
 * The raw-body call the crypto endpoints share. The `OlmMachine` hands out
 * requests whose bodies are JSON strings and wants the response body back as
 * text, so {@link matrixRawRequest} sends the given body unchanged and returns
 * `{ status, body }` with no reshaping and no schema. A non-2xx answer is the
 * same {@link ApiError} as for `matrixRequest`. Never throws.
 */
import * as v from 'valibot';

import { type MatrixSession, failure, send } from './request';
import { type Result, err, ok } from '../../lib/result';
import type { ApiError } from '../errors';
import { rejectionError } from '../failure';

/** A successful answer as the crypto machine wants it: the status and the untouched body text. */
export type RawResponse = {
  readonly status: number;
  readonly body: string;
};

/** One raw Matrix call; see {@link matrixRawRequest}. */
export type RawRequest = {
  readonly method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  /** The path after `/_matrix/client`, starting with the version, e.g. `/v3/keys/upload`. */
  readonly path: string;
  /** The JSON request body as text, sent byte for byte. */
  readonly body?: string;
  /** Query parameters; `undefined` values are skipped. */
  readonly query?: Readonly<Record<string, string | undefined>>;
  /** A signal that cancels the request, yielding the `aborted` error. */
  readonly signal?: AbortSignal | undefined;
};

/** Sends {@link request} with its body unchanged; the response is left for the caller to read. */
export async function sendRaw(
  session: MatrixSession,
  request: RawRequest,
): Promise<Result<Response, ApiError>> {
  const { body, ...rest } = request;
  return await send(session, {
    ...rest,
    schema: v.never(),
    ...(body === undefined ? {} : { rawBody: body }),
  });
}

/** Reads a response: the status and body text of a 2xx, else the `ApiError` of the failure. */
export async function readRaw(response: Response): Promise<Result<RawResponse, ApiError>> {
  if (!response.ok) {
    return await failure(response, v.never());
  }
  try {
    return ok({ status: response.status, body: await response.text() });
  } catch (error) {
    return err(rejectionError(error));
  }
}

/**
 * Sends {@link request} and returns the answer's status and body text as is,
 * or the {@link ApiError} explaining the failure.
 */
export async function matrixRawRequest(
  session: MatrixSession,
  request: RawRequest,
): Promise<Result<RawResponse, ApiError>> {
  const sent = await sendRaw(session, request);
  return sent.ok ? await readRaw(sent.value) : sent;
}
