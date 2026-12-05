/**
 * The one request a track lookup makes of a music service (decision 10): no
 * credentials, no `Authorization` header, no referrer, a 10 s limit, and an
 * answer that is `unknown` until the caller's schema has parsed it.
 */

import * as v from 'valibot';

import type { LookupFailure, LookupResult } from './chain';
import { type Err, type Result, err, ok } from '../../lib/result';

/** How long a service has to answer. */
const TIMEOUT_MS = 10_000;

/** The statuses that mean the service has no such track to show. */
const NOT_FOUND = new Set([401, 403, 404]);

/** The lookup result that says there is no track. */
type Failed = Extract<LookupResult, { kind: 'failed' }>;

/** No answer, because of {@link reason}. */
function failed(reason: LookupFailure): Err<Failed> {
  return err({ kind: 'failed', reason });
}

/** Fetches {@link url} and parses its JSON; rejects as `fetch` and the body read do. */
async function answer<T>(
  url: string,
  schema: v.GenericSchema<unknown, T>,
  signal: AbortSignal,
): Promise<Result<T, Failed>> {
  const response = await fetch(url, {
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    mode: 'cors',
    signal,
  });
  if (!response.ok) {
    return failed(NOT_FOUND.has(response.status) ? 'notFound' : 'network');
  }
  const parsed = v.safeParse(schema, await response.json());
  return parsed.success ? ok(parsed.output) : failed('unreadable');
}

/** The validated answer of {@link url}, or why there is none; never throws. */
export async function readService<T>(
  url: string,
  schema: v.GenericSchema<unknown, T>,
  signal: AbortSignal,
): Promise<Result<T, Failed>> {
  const request = new AbortController();
  const abort = (): void => {
    request.abort();
  };
  signal.addEventListener('abort', abort);
  if (signal.aborted) {
    abort();
  }
  const timer = setTimeout(abort, TIMEOUT_MS);
  try {
    return await answer(url, schema, request.signal);
  } catch (error) {
    // A body that is not JSON is a SyntaxError; all else is the connection.
    return failed(error instanceof SyntaxError ? 'unreadable' : 'network');
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', abort);
  }
}
