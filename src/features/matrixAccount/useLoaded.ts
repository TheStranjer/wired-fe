/**
 * One call of the account screen, made when its screen opens (WFE-356): the
 * answer, or why there is none, as a value a screen can draw. The call is
 * aborted when the screen goes away, and an answer that arrives after that is
 * dropped.
 */

import { useEffect, useState } from 'react';

import { type ApiError, describeApiError } from '../../api/errors';
import type { Result } from '../../lib/result';

/** What the call has brought so far. */
export type Loaded<T> =
  | { readonly status: 'loading' }
  | { readonly status: 'failed'; readonly message: string }
  | { readonly status: 'ready'; readonly value: T };

/** A call that can be cancelled with its signal. */
export type Load<T> = (signal: AbortSignal) => Promise<Result<T, ApiError>>;

/** Makes {@link load} once for as long as it stays the same function; wrap it in `useCallback`. */
export function useLoaded<T>(load: Load<T>): Loaded<T> {
  const [loaded, setLoaded] = useState<Loaded<T>>({ status: 'loading' });
  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal).then((result) => {
      if (!controller.signal.aborted) {
        setLoaded(
          result.ok
            ? { status: 'ready', value: result.value }
            : { status: 'failed', message: describeApiError(result.error) },
        );
      }
    });
    return () => {
      controller.abort();
    };
  }, [load]);
  return loaded;
}
