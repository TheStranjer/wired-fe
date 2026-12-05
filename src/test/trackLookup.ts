/**
 * The mocked `fetch` the track lookup tests share: recorded service answers,
 * and a request that hangs until it is aborted.
 */
import { vi, type MockInstance } from 'vitest';

/** Answer every request with {@link body} (JSON unless a string) and {@link status}. */
export function answerFetch(body: object | string, status = 200): MockInstance<typeof fetch> {
  const text = typeof body === 'string' ? body : JSON.stringify(body);
  return vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async () => Promise.resolve(new Response(text, { status })));
}

/** Answer MusicBrainz with {@link brainz} and every other service with {@link body}. */
export function answerServices(body: object, brainz: object): MockInstance<typeof fetch> {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const asked = input instanceof Request ? input.url : String(input);
    const answer = asked.startsWith('https://musicbrainz.org/') ? brainz : body;
    return Promise.resolve(new Response(JSON.stringify(answer)));
  });
}

/** A request that only ends when its signal aborts it. */
async function hang(_input: unknown, init?: RequestInit): Promise<Response> {
  return new Promise((_resolve, reject) => {
    const abort = (): void => {
      reject(new DOMException('aborted', 'AbortError'));
    };
    if (init?.signal?.aborted === true) {
      abort();
    }
    init?.signal?.addEventListener('abort', abort);
  });
}

/** Leave every request unanswered. */
export function hangFetch(): MockInstance<typeof fetch> {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(hang);
}
