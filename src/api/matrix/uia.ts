/**
 * User-interactive authentication on a raw call. Cross-signing upload and
 * device deletion answer 401 with `{flows, session, ...}` (client-server API,
 * "User-interactive API") when the account must first prove itself;
 * {@link matrixRawUiaRequest} returns that as a typed `uiaRequired` outcome
 * instead of an error, keeping the body text for the caller to resend with
 * an `auth` block. Any other answer maps as in `matrixRawRequest`.
 */
import * as v from 'valibot';

import { type RawRequest, type RawResponse, readRaw, sendRaw } from './raw';
import type { MatrixSession } from './request';
import { type Result, ok } from '../../lib/result';
import type { ApiError } from '../errors';

/** The 401 body of a user-interactive endpoint. */
const UiaBodySchema = v.object({
  flows: v.array(v.object({ stages: v.array(v.string()) })),
  session: v.optional(v.string()),
  completed: v.optional(v.array(v.string())),
  params: v.optional(v.record(v.string(), v.unknown())),
});

/** The server demands authentication before it does the call. */
type UiaRequired = {
  readonly kind: 'uiaRequired';
  /** The alternative stage lists; completing every stage of one flow satisfies the server. */
  readonly flows: readonly { readonly stages: readonly string[] }[];
  /** The session id to send back in `auth.session`, when the server issued one. */
  readonly session: string | null;
  /** The stages already completed in this session. */
  readonly completed: readonly string[];
  /** Per-stage parameters, keyed by stage type. */
  readonly params: Readonly<Record<string, unknown>>;
  /** The response body text, unchanged. */
  readonly body: string;
};

/** What a user-interactive call comes to: an answer, or the demand to authenticate. */
export type UiaOutcome = ({ readonly kind: 'done' } & RawResponse) | UiaRequired;

/** The JSON value of {@link text}, or null when it is not JSON. */
function decode(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** The {@link UiaRequired} a 401 response's body text holds, or null when it is not a UIA response. */
function uiaRequired(text: string): UiaRequired | null {
  const parsed = v.safeParse(UiaBodySchema, decode(text));
  if (!parsed.success) {
    return null;
  }
  const { flows, session, completed, params } = parsed.output;
  return {
    kind: 'uiaRequired',
    flows,
    session: session ?? null,
    completed: completed ?? [],
    params: params ?? {},
    body: text,
  };
}

/** The body text of a copy of {@link response}, or empty when it cannot be read (the real read then reports why). */
async function peek(response: Response): Promise<string> {
  try {
    return await response.clone().text();
  } catch {
    return '';
  }
}

/** Reads a 401 for a UIA body, else maps the response like any raw answer. */
async function settle(response: Response): Promise<Result<UiaOutcome, ApiError>> {
  if (response.status === 401) {
    const required = uiaRequired(await peek(response));
    if (required !== null) {
      return ok(required);
    }
  }
  const read = await readRaw(response);
  return read.ok ? ok({ kind: 'done', ...read.value }) : read;
}

/** Sends {@link request}; a UIA 401 is {@link UiaRequired}, a 2xx is `done`, anything else an `ApiError`. */
export async function matrixRawUiaRequest(
  session: MatrixSession,
  request: RawRequest,
): Promise<Result<UiaOutcome, ApiError>> {
  const sent = await sendRaw(session, request);
  return sent.ok ? await settle(sent.value) : sent;
}
