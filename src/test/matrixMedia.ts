/**
 * Helpers for the Matrix media view tests: object URLs that jsdom lacks, and an
 * MSW homeserver that answers `/_matrix/client/v1/media/*` (recording each
 * request, optionally holding the answer back until a gate opens). The cache the
 * views share lives for the whole test file, so each test uses its own `mxc://`
 * ids. The session provider and line fixtures are in
 * `src/views/matrixMediaHarness.tsx`, which may import the layers this one may not.
 */
import { HttpResponse, http } from 'msw';
import { vi } from 'vitest';

import { server } from './server';

/** The media endpoints of the test homeserver: download or thumbnail, server, id. */
const MEDIA_ENDPOINT = 'https://hs.example/_matrix/client/v1/media/:kind/:server/:id';

/**
 * Make `URL.createObjectURL` answer `blob:media-<n>`. The two functions are
 * returned as spies, so a test can see which URLs were made and revoked.
 */
export function stubObjectUrls(): {
  readonly create: ReturnType<typeof vi.fn<(blob: Blob) => string>>;
  readonly revoke: ReturnType<typeof vi.fn<(url: string) => void>>;
} {
  let made = 0;
  const create = vi.fn<(blob: Blob) => string>(() => {
    made += 1;
    return `blob:media-${String(made)}`;
  });
  const revoke = vi.fn<(url: string) => void>();
  Object.defineProperty(URL, 'createObjectURL', { value: create, configurable: true });
  Object.defineProperty(URL, 'revokeObjectURL', { value: revoke, configurable: true });
  return { create, revoke };
}

/** How the test homeserver answers: with a file (the default) or a Matrix 404. */
type Answer = {
  readonly status?: 200 | 404;
  /** Hold every answer back until this promise settles. */
  readonly gate?: Promise<void>;
  /** The bytes of the file; three bytes when not given. */
  readonly bytes?: Uint8Array<ArrayBuffer>;
};

/** Answer the media endpoints; the returned list gets `<path><query>` of each request. */
export function serveMatrixMedia(answer: Answer = {}): string[] {
  const requests: string[] = [];
  server.use(
    http.get(MEDIA_ENDPOINT, async ({ request }) => {
      const url = new URL(request.url);
      requests.push(`${url.pathname.replace('/_matrix/client/v1/media', '')}${url.search}`);
      await answer.gate;
      return answer.status === 404
        ? HttpResponse.json({ errcode: 'M_NOT_FOUND', error: 'Not found' }, { status: 404 })
        : HttpResponse.arrayBuffer((answer.bytes ?? new Uint8Array([1, 2, 3])).buffer, {
            headers: { 'Content-Type': 'image/png' },
          });
    }),
  );
  return requests;
}

/** A gate for {@link serveMatrixMedia}: `opens` is what the homeserver waits on, `open()` lets the answers go. */
export function gate(): { readonly opens: Promise<void>; readonly open: () => void } {
  let open: () => void = () => undefined;
  const opens = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { opens, open };
}
