/**
 * Tests for the Olm machine step of the sync loop (WFE-383) with a fake step
 * and fake timers: it gets each response before the listeners and the reducer,
 * the next response waits for it, and a stop during it drops the response.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { startSync } from './syncEngine';
import { FAKE_SESSION, answer, fakes, response } from './syncEngineFixtures';
import { onSync } from './syncEvents';

/** Runs everything that is ready now, without moving the clock. */
async function settle(): Promise<void> {
  await vi.advanceTimersByTimeAsync(0);
}

/** A promise settled by hand. */
function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve = (): void => undefined;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe('the crypto step of the sync loop', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('gives the step each response with its account, before the listeners and the reducer', async () => {
    const { deps, receive, dispatch } = fakes([answer('s1')]);
    const seen: string[] = [];
    receive.mockImplementation(async (_key, { next_batch: batch }) => {
      seen.push(`receive ${batch}`);
      await Promise.resolve();
    });
    const off = onSync(({ nextBatch }) => {
      seen.push(`listener ${nextBatch}`);
    });
    dispatch.mockImplementation(() => {
      seen.push('dispatch');
    });

    const stop = startSync(FAKE_SESSION, dispatch, deps);
    await settle();
    stop();
    off();

    expect(receive).toHaveBeenCalledExactlyOnceWith(FAKE_SESSION.accountKey, response('s1'));
    expect(seen).toStrictEqual(['receive s1', 'listener s1', 'dispatch']);
  });

  it('does not ask for the next response before the step of this one is over', async () => {
    const { deps, receive, syncOnce, dispatch } = fakes([answer('s1'), answer('s2')]);
    const first = deferred();
    receive.mockImplementationOnce(async () => {
      await first.promise;
    });

    const stop = startSync(FAKE_SESSION, dispatch, deps);
    await settle();

    expect(syncOnce).toHaveBeenCalledTimes(1);
    expect(dispatch).not.toHaveBeenCalled();

    first.resolve();
    await settle();
    stop();

    expect(syncOnce).toHaveBeenCalledTimes(3);
    expect(receive.mock.calls.map(([, { next_batch: batch }]) => batch)).toStrictEqual([
      's1',
      's2',
    ]);
    expect(dispatch.mock.calls.map(([action]) => action.type)).toStrictEqual([
      'matrixSynced',
      'matrixSynced',
    ]);
  });

  it('decrypts each response after the machine has it, and dispatches the decrypted one', async () => {
    const { deps, receive, decrypt, dispatch } = fakes([answer('s1')]);
    const seen: string[] = [];
    receive.mockImplementation(async () => {
      seen.push('receive');
      await Promise.resolve();
    });
    const decrypted = response('decrypted');
    decrypt.mockImplementation(async () => {
      seen.push('decrypt');
      return await Promise.resolve(decrypted);
    });

    const stop = startSync(FAKE_SESSION, dispatch, deps);
    await settle();
    stop();

    expect(decrypt).toHaveBeenCalledExactlyOnceWith(FAKE_SESSION.accountKey, response('s1'));
    expect(seen).toStrictEqual(['receive', 'decrypt']);
    expect(dispatch).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'matrixSynced', response: decrypted }),
    );
  });

  it('drops a response whose step was still running when the loop was stopped', async () => {
    const { deps, receive, dispatch } = fakes([answer('s1')]);
    const first = deferred();
    receive.mockImplementationOnce(async () => {
      await first.promise;
    });

    const stop = startSync(FAKE_SESSION, dispatch, deps);
    await settle();
    stop();
    first.resolve();
    await settle();

    expect(dispatch).not.toHaveBeenCalled();
  });
});
