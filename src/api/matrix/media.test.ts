/**
 * Tests for `fetchMedia`: the authenticated download and thumbnail paths of
 * `authed-content-repo.yaml`, the bearer header, the blob it returns and each
 * way it fails.
 */
import { HttpResponse, http } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { fetchMedia } from './media';
import { server } from '../../test/server';

const BASE = 'https://matrix.example';
const SESSION = { baseUrl: BASE, token: 'tok' };
const DOWNLOAD = `${BASE}/_matrix/client/v1/media/download/remote.example/abc`;
const THUMBNAIL = `${BASE}/_matrix/client/v1/media/thumbnail/remote.example/abc`;

describe(fetchMedia, () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('downloads the file as a blob with its content type', async () => {
    server.use(
      http.get(DOWNLOAD, () =>
        HttpResponse.arrayBuffer(new Uint8Array([1, 2, 3]).buffer, {
          headers: { 'Content-Type': 'image/png' },
        }),
      ),
    );

    await expect(fetchMedia(SESSION, 'mxc://remote.example/abc')).resolves.toMatchObject({
      ok: true,
      value: { type: 'image/png', size: 3 },
    });
  });

  it('sends the bearer token', async () => {
    let authorization: string | null = null;
    server.use(
      http.get(DOWNLOAD, ({ request }) => {
        authorization = request.headers.get('Authorization');
        return HttpResponse.arrayBuffer(new ArrayBuffer(1));
      }),
    );

    await fetchMedia(SESSION, 'mxc://remote.example/abc');

    expect(authorization).toBe('Bearer tok');
  });

  it('asks for a thumbnail with its size and method', async () => {
    let search = '';
    server.use(
      http.get(THUMBNAIL, ({ request }) => {
        search = new URL(request.url).search;
        return HttpResponse.arrayBuffer(new ArrayBuffer(1));
      }),
    );

    const result = await fetchMedia(SESSION, 'mxc://remote.example/abc', {
      thumbnail: { w: 32, h: 32, method: 'crop' },
    });

    expect(result.ok).toBe(true);
    expect(search).toBe('?width=32&height=32&method=crop');
  });

  it('puts a server port in the path as one segment', async () => {
    let path = '';
    server.use(
      http.get(`${BASE}/_matrix/client/v1/media/download/*`, ({ request }) => {
        path = new URL(request.url).pathname;
        return HttpResponse.arrayBuffer(new ArrayBuffer(1));
      }),
    );

    await fetchMedia(SESSION, 'mxc://remote.example:8448/abc');

    expect(path).toBe('/_matrix/client/v1/media/download/remote.example%3A8448/abc');
  });

  it('refuses an invalid mxc URI without sending anything', async () => {
    const spy = vi.spyOn(globalThis, 'fetch');

    const result = await fetchMedia(SESSION, 'https://remote.example/abc');

    expect(result).toStrictEqual({
      ok: false,
      error: { kind: 'parse', message: 'Not a valid mxc:// address: https://remote.example/abc' },
    });
    expect(spy).not.toHaveBeenCalled();
  });

  it('fails with the matrix error of a refusal', async () => {
    server.use(
      http.get(DOWNLOAD, () =>
        HttpResponse.json({ errcode: 'M_NOT_FOUND', error: 'Not found' }, { status: 404 }),
      ),
    );

    const result = await fetchMedia(SESSION, 'mxc://remote.example/abc');

    expect(result).toMatchObject({
      ok: false,
      error: { kind: 'matrix', status: 404, error: { type: 'not-found' } },
    });
  });

  it('fails with a network error when the request cannot be sent', async () => {
    server.use(http.get(DOWNLOAD, () => HttpResponse.error()));

    const result = await fetchMedia(SESSION, 'mxc://remote.example/abc');

    expect(result).toMatchObject({ ok: false, error: { kind: 'network' } });
  });

  it('fails with a network error when the body cannot be read', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      blob: vi.fn<() => Promise<Blob>>().mockRejectedValue(new Error('stream broke')),
    } as unknown as Response);

    const result = await fetchMedia(SESSION, 'mxc://remote.example/abc');

    expect(result).toStrictEqual({
      ok: false,
      error: { kind: 'network', message: 'stream broke' },
    });
  });
});
