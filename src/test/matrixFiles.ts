/**
 * The scaffolding of the Matrix file-send tests (WFE-388): a `fetch` that
 * answers the three calls a file send makes (the upload limit, the upload and
 * the `PUT .../send`) from lists and records them, and a file to send. Nothing
 * reaches a network.
 */
import { vi } from 'vitest';

/** One call the fake homeserver saw. */
export type FileCall = {
  readonly kind: 'config' | 'upload' | 'send';
  readonly path: string;
  readonly query: string;
  readonly body: unknown;
};

/** What the fake homeserver answers: the limit, each upload, each send. */
export type FileAnswers = {
  readonly config?: Response;
  readonly uploads?: readonly Response[];
  readonly sends?: readonly Response[];
};

/** The homeserver taking an upload as {@link mediaId}. */
export function uploaded(mediaId: string): Response {
  return Response.json({ content_uri: `mxc://wired.example/${mediaId}` });
}

/** The homeserver naming its upload limit. */
export function limitOf(bytes: number): Response {
  return Response.json({ 'm.upload.size': bytes });
}

/** The kind of call a request path is. */
function kindOf(path: string): FileCall['kind'] {
  if (path.endsWith('/media/config')) {
    return 'config';
  }
  return path.includes('/upload') ? 'upload' : 'send';
}

/** What the request body of a call was: JSON parsed, a blob as it is. */
function bodyOf(body: unknown): unknown {
  return typeof body === 'string' ? JSON.parse(body) : (body ?? null);
}

/**
 * Makes `fetch` answer from {@link answers} (a limit of 1 MB when none is
 * given) and returns the calls seen so far. A call with no answer left throws.
 */
export function answerFiles(answers: FileAnswers): FileCall[] {
  const seen: FileCall[] = [];
  const config = answers.config ?? limitOf(1_000_000);
  const queues = { upload: [...(answers.uploads ?? [])], send: [...(answers.sends ?? [])] };
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    await Promise.resolve();
    const url = new URL(input instanceof Request ? input.url : String(input));
    const kind = kindOf(url.pathname);
    seen.push({ kind, path: url.pathname, query: url.search, body: bodyOf(init?.body) });
    const answer = kind === 'config' ? config.clone() : queues[kind].shift();
    if (answer === undefined) {
      throw new Error(`no answer left for ${kind}`);
    }
    return answer;
  });
  return seen;
}

/** A file of {@link size} bytes with the given name and content type. */
export function fileOf(name: string, type: string, size = 4): File {
  return new File([new Uint8Array(size)], name, { type });
}
