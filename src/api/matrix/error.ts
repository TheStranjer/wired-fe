/**
 * The Matrix "Standard error response" (`{errcode, error}`, client-server API
 * spec) as a typed failure: {@link parseMatrixError} reads a failed response
 * body and sorts it by `errcode`, keeping the extra keys the codes we act on
 * carry (`retry_after_ms`, `soft_logout`). Any other code keeps its `errcode`.
 */
import * as v from 'valibot';

/** What every Matrix error carries: the code and a human-readable message. */
type MatrixErrorBase = {
  readonly errcode: string;
  /** The server's `error` string, or the code when it sent none. */
  readonly message: string;
};

/** A Matrix API error, told apart by {@link MatrixError.type}. */
export type MatrixError =
  | (MatrixErrorBase & {
      readonly type: 'limit-exceeded';
      /** How long the server asks us to wait, in milliseconds; null when it did not say. */
      readonly retryAfterMs: number | null;
    })
  | (MatrixErrorBase & {
      readonly type: 'unknown-token';
      /** Whether the session is only soft-logged-out, so a login can keep its keys. */
      readonly softLogout: boolean;
    })
  | (MatrixErrorBase & { readonly type: 'forbidden' | 'not-found' | 'unknown' | 'other' });

/** The standard error response; `errcode` is the only key the spec makes mandatory in practice. */
const ErrorBodySchema = v.object({
  errcode: v.string(),
  error: v.optional(v.string()),
  retry_after_ms: v.optional(v.number()),
  soft_logout: v.optional(v.boolean()),
});

/** A validated standard error response. */
type ErrorBody = v.InferOutput<typeof ErrorBodySchema>;

/** Sorts a validated error body by its `errcode`. */
function classify(body: ErrorBody): MatrixError {
  const base = { errcode: body.errcode, message: body.error ?? body.errcode };
  switch (body.errcode) {
    case 'M_LIMIT_EXCEEDED':
      return { ...base, type: 'limit-exceeded', retryAfterMs: body.retry_after_ms ?? null };
    case 'M_UNKNOWN_TOKEN':
      return { ...base, type: 'unknown-token', softLogout: body.soft_logout ?? false };
    case 'M_FORBIDDEN':
      return { ...base, type: 'forbidden' };
    case 'M_NOT_FOUND':
      return { ...base, type: 'not-found' };
    case 'M_UNKNOWN':
      return { ...base, type: 'unknown' };
    default:
      return { ...base, type: 'other' };
  }
}

/** The JSON value of {@link text}, or null when it is not JSON. */
function decode(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/**
 * The {@link MatrixError} a failed response's body text holds, or null when
 * the body is not JSON or not a standard error response (a proxy's HTML page,
 * an empty body); the caller then falls back to the plain HTTP failure.
 */
export function parseMatrixError(text: string): MatrixError | null {
  const parsed = v.safeParse(ErrorBodySchema, decode(text));
  return parsed.success ? classify(parsed.output) : null;
}
