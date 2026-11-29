/**
 * Tests `syncOnce`: the query parameters of each option, the parsed spec
 * example (fixtures/matrix/sync.json), and a cancelled long poll.
 */
import { describe, expect, it } from 'vitest';

import { syncOnce } from './sync';
import { MATRIX_SESSION, answerMatrix } from '../../test/matrixCalls';
import spec from '../fixtures/matrix/sync.json';
import empty from '../fixtures/matrix/sync_empty.json';

describe(syncOnce, () => {
  it('sends only the timeout and the filter by default', async () => {
    const calls = answerMatrix(empty);

    const result = await syncOnce(MATRIX_SESSION, { timeoutMs: 30000, filterId: 'f1' });

    expect(calls).toStrictEqual([
      { method: 'GET', path: '/v3/sync', search: '?timeout=30000&filter=f1', body: null },
    ]);
    expect(result).toMatchObject({ ok: true, value: { next_batch: 's1_1_1' } });
  });

  it('sends since, set_presence and full_state when given', async () => {
    const calls = answerMatrix(empty);

    await syncOnce(MATRIX_SESSION, {
      since: 's72595_4483_1934',
      timeoutMs: 0,
      filterId: 'f1',
      setPresence: 'offline',
      fullState: true,
    });

    const params = new URLSearchParams(calls[0]?.search);

    expect(Object.fromEntries(params)).toStrictEqual({
      since: 's72595_4483_1934',
      timeout: '0',
      filter: 'f1',
      set_presence: 'offline',
      full_state: 'true',
    });
  });

  it('parses the spec example', async () => {
    answerMatrix(spec);

    const result = await syncOnce(MATRIX_SESSION, { timeoutMs: 0, filterId: 'f1' });

    expect(result).toMatchObject({ ok: true, value: { next_batch: 's72595_4483_1934' } });
  });

  it('fails with aborted when the signal is aborted', async () => {
    answerMatrix(empty);
    const controller = new AbortController();
    controller.abort();

    const result = await syncOnce(
      MATRIX_SESSION,
      { timeoutMs: 30000, filterId: 'f1' },
      controller.signal,
    );

    expect(result).toStrictEqual({ ok: false, error: { kind: 'aborted' } });
  });

  it('fails with the matrix error of an unknown filter', async () => {
    answerMatrix({ errcode: 'M_NOT_FOUND', error: 'No such filter' }, 404);

    const result = await syncOnce(MATRIX_SESSION, { timeoutMs: 0, filterId: 'gone' });

    expect(result).toMatchObject({ ok: false, error: { kind: 'matrix', status: 404 } });
  });
});
