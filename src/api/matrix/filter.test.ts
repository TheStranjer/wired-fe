/**
 * Tests the sync filter: the body WiredFE uploads, the path of the upload and
 * of the download, and the failures.
 */
import { describe, expect, it } from 'vitest';

import { WIRED_SYNC_FILTER, getFilter, uploadFilter } from './filter';
import { MATRIX_SESSION, answerMatrix } from '../../test/matrixCalls';

const SESSION = { ...MATRIX_SESSION, userId: '@alice:example.org' };

describe('the Wired sync filter', () => {
  it('limits the timeline, loads members lazily and leaves out left rooms', () => {
    expect(WIRED_SYNC_FILTER).toStrictEqual({
      room: {
        timeline: { limit: 30, lazy_load_members: true },
        state: { lazy_load_members: true },
        include_leave: false,
      },
    });
  });
});

describe(uploadFilter, () => {
  it('posts the filter under the user id and returns the filter id', async () => {
    const calls = answerMatrix({ filter_id: '66696p746572' });

    const result = await uploadFilter(SESSION, WIRED_SYNC_FILTER);

    expect(calls).toStrictEqual([
      {
        method: 'POST',
        path: '/v3/user/%40alice%3Aexample.org/filter',
        search: '',
        body: WIRED_SYNC_FILTER,
      },
    ]);
    expect(result).toStrictEqual({ ok: true, value: '66696p746572' });
  });

  it('fails when the answer has no filter id', async () => {
    answerMatrix({});

    const result = await uploadFilter(SESSION, WIRED_SYNC_FILTER);

    expect(result).toMatchObject({ ok: false, error: { kind: 'parse' } });
  });
});

describe(getFilter, () => {
  it('gets the stored filter by id', async () => {
    const calls = answerMatrix(WIRED_SYNC_FILTER);

    const result = await getFilter(SESSION, 'f1');

    expect(calls).toStrictEqual([
      { method: 'GET', path: '/v3/user/%40alice%3Aexample.org/filter/f1', search: '', body: null },
    ]);
    expect(result).toStrictEqual({ ok: true, value: WIRED_SYNC_FILTER });
  });
});
