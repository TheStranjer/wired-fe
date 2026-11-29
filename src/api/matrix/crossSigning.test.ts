/**
 * Tests the cross-signing endpoints: bodies go out unchanged, answers come back
 * raw, and the 401 user-interactive-auth response of the device-signing upload
 * is the typed `uiaRequired` outcome.
 */
import { describe, expect, it } from 'vitest';

import { uploadDeviceSigning, uploadSignatures } from './crossSigning';
import { recordCalls } from '../../test/matrixCalls';
import uiaFixture from '../fixtures/matrix/uia_required.json';

const BASE = 'https://matrix.example';
const SESSION = { baseUrl: BASE, token: 'tok' };
const BODY = '{ "master_key" :{"user_id":"@a:b"},\n"auth":{} }';

describe(uploadDeviceSigning, () => {
  it('posts the body to /v3/keys/device_signing/upload and returns the raw answer', async () => {
    const seen = recordCalls(BASE, () => new Response('{ }', { status: 200 }));

    const result = await uploadDeviceSigning(SESSION, BODY);

    expect(result).toStrictEqual({ ok: true, value: { kind: 'done', status: 200, body: '{ }' } });
    expect(seen).toMatchObject([
      { method: 'POST', path: '/_matrix/client/v3/keys/device_signing/upload', body: BODY },
    ]);
  });

  it('returns uiaRequired for a 401 with flows and a session', async () => {
    const text = JSON.stringify(uiaFixture);
    recordCalls(BASE, () => new Response(text, { status: 401 }));

    const result = await uploadDeviceSigning(SESSION, BODY);

    expect(result).toMatchObject({
      ok: true,
      value: { kind: 'uiaRequired', session: 'xxxxxxyz', body: text },
    });
  });
});

describe(uploadSignatures, () => {
  it('posts the body to /v3/keys/signatures/upload and returns the raw answer', async () => {
    const seen = recordCalls(BASE, () => new Response('{"failures" : {}}', { status: 200 }));

    const result = await uploadSignatures(SESSION, BODY);

    expect(result).toStrictEqual({ ok: true, value: { status: 200, body: '{"failures" : {}}' } });
    expect(seen).toMatchObject([
      { method: 'POST', path: '/_matrix/client/v3/keys/signatures/upload', body: BODY },
    ]);
  });
});
