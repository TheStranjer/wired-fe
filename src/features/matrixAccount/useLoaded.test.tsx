/**
 * Tests for the account screens' one call (WFE-356): the answer, the failure,
 * and the guard that drops an answer arriving after the screen went away. The
 * call is held in the test's hand so the order of events is exact.
 */
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useLoaded } from './useLoaded';
import type { ApiError } from '../../api/errors';
import { type Result, ok } from '../../lib/result';

/** A call whose answer the test gives when it likes, and the signals it was made with. */
function held(): {
  load: (signal: AbortSignal) => Promise<Result<string, ApiError>>;
  answer: (result: Result<string, ApiError>) => Promise<void>;
  signals: AbortSignal[];
} {
  const signals: AbortSignal[] = [];
  let settle: (result: Result<string, ApiError>) => void = () => undefined;
  const pending = new Promise<Result<string, ApiError>>((resolve) => {
    settle = resolve;
  });
  return {
    signals,
    load: async (signal) => {
      signals.push(signal);
      return await pending;
    },
    answer: async (result) => {
      await act(async () => {
        settle(result);
        await pending;
      });
    },
  };
}

describe(useLoaded, () => {
  it('is loading, then ready with the answer', async () => {
    const call = held();
    const { result } = renderHook(() => useLoaded(call.load));

    expect(result.current).toStrictEqual({ status: 'loading' });

    await call.answer(ok('here'));

    expect(result.current).toStrictEqual({ status: 'ready', value: 'here' });
  });

  it('is failed with the error in words', async () => {
    const call = held();
    const { result } = renderHook(() => useLoaded(call.load));

    await call.answer({ ok: false, error: { kind: 'aborted' } });

    expect(result.current).toStrictEqual({ status: 'failed', message: 'Request cancelled' });
  });

  it('aborts the call and drops its answer when the screen goes away', async () => {
    const call = held();
    const { result, unmount } = renderHook(() => useLoaded(call.load));

    unmount();
    await call.answer(ok('late'));

    expect(call.signals[0]?.aborted).toBe(true);
    expect(result.current).toStrictEqual({ status: 'loading' });
  });
});
