/**
 * How the sync loop waits after a failed request (WFE-362): 1, 2, 4, 8 and then
 * 16 s, longer when a 429 asks for it, and an abortable sleep. `M_UNKNOWN_TOKEN`
 * is the one error that ends the loop.
 */
import type { ApiError } from '../api/errors';

/** The first wait after a failure, doubled on each one in a row. */
const FIRST_BACKOFF_MS = 1000;

/** The longest wait after a failure. */
const MAX_BACKOFF_MS = 16000;

/** The wait before retrying after {@link failures} failures in a row: 1, 2, 4, 8, then 16 s. */
export function backoffMs(failures: number): number {
  return Math.min(FIRST_BACKOFF_MS * 2 ** (failures - 1), MAX_BACKOFF_MS);
}

/** How long to wait after {@link error}: the backoff, or longer when the homeserver asked for it. */
export function waitAfter(failures: number, error: ApiError): number {
  const wait = backoffMs(failures);
  if (error.kind === 'matrix' && error.error.type === 'limit-exceeded') {
    return Math.max(wait, error.error.retryAfterMs ?? 0);
  }
  return wait;
}

/** Whether {@link error} is the session saying its token is dead for good. */
export function isExpired(error: ApiError): boolean {
  return error.kind === 'matrix' && error.error.type === 'unknown-token';
}

/** Resolves after {@link ms}, or at once when {@link signal} aborts. */
export async function sleep(ms: number, signal: AbortSignal): Promise<void> {
  await new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        resolve();
      },
      { once: true },
    );
  });
}
