/**
 * The scaffolding of the encrypted file-send tests (WFE-395): a `fetch` that
 * takes uploads and everything else a send makes and records them. Nothing
 * reaches a network.
 */
import { vi } from 'vitest';

/** One upload the fake homeserver took. */
type Upload = {
  readonly type: string | null;
  readonly query: string;
  readonly bytes: Uint8Array;
};

/** What the fake homeserver took: the uploads and the paths of the events. */
type Taken = { readonly uploads: Upload[]; readonly sends: string[] };

/** Records {@link request} as an upload and answers with the next address. */
async function take(taken: Taken, request: Request, query: string): Promise<Response> {
  const bytes = new Uint8Array(await request.arrayBuffer());
  taken.uploads.push({ type: request.headers.get('content-type'), query, bytes });
  return Response.json({ content_uri: `mxc://wired.example/up${String(taken.uploads.length)}` });
}

/** Makes `fetch` take uploads (or refuse them when {@link refuse}) and everything else, recording both. */
export function serve(refuse = false): Taken {
  const taken: Taken = { uploads: [], sends: [] };
  vi.mocked(globalThis.fetch).mockImplementation(async (input, init) => {
    const request = new Request(input, init);
    const { pathname, search } = new URL(request.url);
    if (pathname.endsWith('/media/config')) {
      return Response.json({ 'm.upload.size': 1_000_000 });
    }
    if (pathname.endsWith('/upload')) {
      return refuse
        ? Response.json({ errcode: 'M_UNKNOWN', error: 'down' }, { status: 500 })
        : await take(taken, request, search);
    }
    if (pathname.includes('/send/')) {
      taken.sends.push(pathname);
    }
    return Response.json({ event_id: '$sent', one_time_keys: {} });
  });
  return taken;
}
