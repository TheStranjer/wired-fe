/**
 * Tests for `uploadMedia` and `fetchUploadLimit` (WFE-388): the request of
 * `content-repo.yaml` (raw bytes under the file's content type to
 * `/_matrix/media/v3/upload?filename=` with the bearer token), the local
 * refusal of a file over `m.upload.size`, the limit asked of the server when
 * the caller has none, and each way the calls fail.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { fetchUploadLimit, uploadMedia, uploadWithin } from './media';
import { server } from '../../test/server';
import { describeApiError } from '../errors';

const BASE = 'https://matrix.example';
const SESSION = { baseUrl: BASE, token: 'tok' };
const UPLOAD = `${BASE}/_matrix/media/v3/upload`;
const CONFIG = `${BASE}/_matrix/client/v1/media/config`;

/** What the fake upload endpoint saw. */
type Seen = { url: string; authorization: string | null; type: string | null; bytes: number };

/** Serves the upload with {@link answer}, recording the request into the returned object. */
function servingUpload(answer: () => Response): Seen {
  const seen: Seen = { url: '', authorization: null, type: null, bytes: -1 };
  server.use(
    http.post(UPLOAD, async ({ request }) => {
      seen.url = request.url;
      seen.authorization = request.headers.get('Authorization');
      seen.type = request.headers.get('Content-Type');
      seen.bytes = (await request.arrayBuffer()).byteLength;
      return answer();
    }),
  );
  return seen;
}

/** A successful upload answer. */
const taken = (): Response => HttpResponse.json({ content_uri: 'mxc://matrix.example/abc' });

describe(uploadMedia, () => {
  it('posts the raw bytes under their content type and returns the mxc', async () => {
    const seen = servingUpload(taken);
    const file = new File([new Uint8Array(5)], 'lain.png', { type: 'image/png' });

    const result = await uploadWithin(SESSION, { file, filename: 'lain.png' }, null);

    expect(result).toStrictEqual({ ok: true, value: 'mxc://matrix.example/abc' });
    expect(seen).toStrictEqual({
      url: `${UPLOAD}?filename=lain.png`,
      authorization: 'Bearer tok',
      type: 'image/png',
      bytes: 5,
    });
  });

  it('sends a file of no known type as octet-stream and escapes its name', async () => {
    const seen = servingUpload(taken);

    await uploadWithin(
      SESSION,
      { file: new Blob([new Uint8Array(1)]), filename: 'a b&c.bin' },
      null,
    );

    expect(seen.type).toBe('application/octet-stream');
    expect(seen.url).toBe(`${UPLOAD}?filename=a+b%26c.bin`);
  });

  it('refuses a file over the limit without sending anything', async () => {
    const seen = servingUpload(taken);

    const result = await uploadWithin(
      SESSION,
      { file: new Blob([new Uint8Array(2048)]), filename: 'big.bin' },
      1024,
    );

    expect(result).toMatchObject({
      ok: false,
      error: { kind: 'matrix', status: 413, error: { errcode: 'M_TOO_LARGE' } },
    });
    expect(describeApiError(result.ok ? { kind: 'aborted' } : result.error)).toMatch(
      /^Matrix error M_TOO_LARGE: File is .*2.*; this server takes at most .*1/u,
    );
    expect(seen.url).toBe('');
  });

  it('takes a file of exactly the limit', async () => {
    servingUpload(taken);

    const result = await uploadWithin(
      SESSION,
      { file: new Blob([new Uint8Array(4)]), filename: 'ok.bin' },
      4,
    );

    expect(result.ok).toBe(true);
  });

  it('asks the server for its limit when the caller has none', async () => {
    servingUpload(taken);
    server.use(http.get(CONFIG, () => HttpResponse.json({ 'm.upload.size': 2 })));

    const result = await uploadMedia(SESSION, new Blob([new Uint8Array(3)]), 'big.bin');

    expect(result).toMatchObject({ ok: false, error: { error: { errcode: 'M_TOO_LARGE' } } });
  });

  it('uploads a file that fits the limit the server names', async () => {
    servingUpload(taken);
    server.use(http.get(CONFIG, () => HttpResponse.json({ 'm.upload.size': 10 })));

    const result = await uploadMedia(SESSION, new Blob([new Uint8Array(3)]), 'ok.bin');

    expect(result).toStrictEqual({ ok: true, value: 'mxc://matrix.example/abc' });
  });

  it('returns the homeserver’s refusal', async () => {
    servingUpload(() =>
      HttpResponse.json({ errcode: 'M_TOO_LARGE', error: 'Upload too large' }, { status: 413 }),
    );

    const result = await uploadWithin(SESSION, { file: new Blob([]), filename: 'a.bin' }, null);

    expect(result).toMatchObject({ ok: false, error: { kind: 'matrix', status: 413 } });
  });

  it('is a parse error when the answer has no content_uri', async () => {
    servingUpload(() => HttpResponse.json({}));

    const result = await uploadWithin(SESSION, { file: new Blob([]), filename: 'a.bin' }, null);

    expect(result).toMatchObject({ ok: false, error: { kind: 'parse' } });
  });
});

describe(fetchUploadLimit, () => {
  it('reads m.upload.size', async () => {
    server.use(http.get(CONFIG, () => HttpResponse.json({ 'm.upload.size': 50_000_000 })));

    await expect(fetchUploadLimit(SESSION)).resolves.toBe(50_000_000);
  });

  it('is null when the server names no limit', async () => {
    server.use(http.get(CONFIG, () => HttpResponse.json({})));

    await expect(fetchUploadLimit(SESSION)).resolves.toBeNull();
  });

  it('is null when the question fails', async () => {
    server.use(
      http.get(CONFIG, () => HttpResponse.json({ errcode: 'M_UNKNOWN' }, { status: 500 })),
    );

    await expect(fetchUploadLimit(SESSION)).resolves.toBeNull();
  });
});
