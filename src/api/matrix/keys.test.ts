/**
 * Tests the device-key endpoints: each sends its body unchanged to the spec
 * path and returns the raw answer.
 */
import { describe, expect, it } from 'vitest';

import { claimKeys, getKeyChanges, queryKeys, uploadKeys } from './keys';
import { recordCalls } from '../../test/matrixCalls';

const BASE = 'https://matrix.example';
const SESSION = { baseUrl: BASE, token: 'tok' };
const BODY = '{ "device_keys" :{"user_id":"@a:b"},\n"x":"\\u00e9" }';
const ANSWER = '{"one_time_key_counts" :{"curve25519":10}}';

describe(uploadKeys, () => {
  it('posts the body to /v3/keys/upload and returns the raw answer', async () => {
    const seen = recordCalls(BASE, () => new Response(ANSWER, { status: 200 }));

    const result = await uploadKeys(SESSION, BODY);

    expect(result).toStrictEqual({ ok: true, value: { status: 200, body: ANSWER } });
    expect(seen).toMatchObject([
      { method: 'POST', path: '/_matrix/client/v3/keys/upload', body: BODY },
    ]);
  });
});

describe(queryKeys, () => {
  it('posts the body to /v3/keys/query and returns the raw answer', async () => {
    const seen = recordCalls(BASE, () => new Response(ANSWER, { status: 200 }));

    const result = await queryKeys(SESSION, BODY);

    expect(result).toStrictEqual({ ok: true, value: { status: 200, body: ANSWER } });
    expect(seen).toMatchObject([
      { method: 'POST', path: '/_matrix/client/v3/keys/query', body: BODY },
    ]);
  });
});

describe(claimKeys, () => {
  it('posts the body to /v3/keys/claim and returns the raw answer', async () => {
    const seen = recordCalls(BASE, () => new Response(ANSWER, { status: 200 }));

    const result = await claimKeys(SESSION, BODY);

    expect(result).toStrictEqual({ ok: true, value: { status: 200, body: ANSWER } });
    expect(seen).toMatchObject([
      { method: 'POST', path: '/_matrix/client/v3/keys/claim', body: BODY },
    ]);
  });
});

describe(getKeyChanges, () => {
  it('gets /v3/keys/changes with both tokens and returns the raw answer', async () => {
    const seen = recordCalls(BASE, () => new Response(ANSWER, { status: 200 }));

    const result = await getKeyChanges(SESSION, { from: 's1_2', to: 's3_4' });

    expect(result).toStrictEqual({ ok: true, value: { status: 200, body: ANSWER } });
    expect(seen).toMatchObject([
      {
        method: 'GET',
        path: '/_matrix/client/v3/keys/changes',
        search: '?from=s1_2&to=s3_4',
        body: '',
      },
    ]);
  });
});
