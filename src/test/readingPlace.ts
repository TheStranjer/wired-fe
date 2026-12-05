/**
 * Test doubles for the reading place (decision 22): a timer run by hand, an
 * entry view the test answers itself (jsdom lays nothing out), a store in
 * memory, and the marker and home timeline endpoints over the MSW server.
 */
import { HttpResponse, http } from 'msw';

import { accountOn } from './backendSessions';
import { status } from './fixtures';
import { memoryBackend } from './memoryBackend';
import { server } from './server';
import { createPlaceStore } from '../storage/readingPlaces';
import { createStore, type Store } from '../storage/store';

export const ORIGIN = 'https://wired.example';
export const ACCOUNT = accountOn(ORIGIN, 'lain');

const MARKERS = `${ORIGIN}/api/v1/markers`;
const HOME = `${ORIGIN}/api/v1/timelines/home`;

/** A store of its own in memory. */
export function memoryStore(): Store {
  return createStore('test', memoryBackend());
}

/** Reading places of their own in memory. */
export function memoryPlaces(): ReturnType<typeof createPlaceStore> {
  return createPlaceStore(memoryStore());
}

/** One task waiting on the hand-run timer. */
type Task = { readonly task: () => void; readonly ms: number };

/** The hand-run timer. */
type ManualAfter = {
  readonly after: (task: () => void, ms: number) => () => void;
  /** How many tasks wait for `ms`. */
  readonly waiting: (ms: number) => number;
  /** Run the tasks waiting for `ms`. */
  readonly run: (ms: number) => void;
};

/** A one-shot timer whose tasks run only when the test says so. */
export function manualAfter(): ManualAfter {
  const tasks = new Map<number, Task>();
  let next = 0;
  return {
    after: (task, ms) => {
      next += 1;
      const id = next;
      tasks.set(id, { task, ms });
      return () => {
        tasks.delete(id);
      };
    },
    waiting: (ms) => [...tasks.values()].filter((one) => one.ms === ms).length,
    run: (ms) => {
      for (const [id, one] of [...tasks]) {
        if (one.ms === ms) {
          tasks.delete(id);
          one.task();
        }
      }
    },
  };
}

/** An entry view the test answers. */
type FakeEntryView = {
  /** What the view reports as fully visible: `above`, then the bottom entry. */
  readonly seen: { above: readonly string[]; bottom: string | null };
  /** The entries it was asked to show. */
  readonly scrolledTo: string[];
  readonly view: {
    readonly visibleEntries: () => readonly string[];
    readonly offsetFromBottom: (scroller: HTMLElement, id: string) => number;
  };
};

/** A fresh {@link FakeEntryView} seeing nothing. */
export function fakeEntryView(): FakeEntryView {
  const seen: FakeEntryView['seen'] = { above: [], bottom: null };
  const scrolledTo: string[] = [];
  return {
    seen,
    scrolledTo,
    view: {
      visibleEntries: () => (seen.bottom === null ? seen.above : [...seen.above, seen.bottom]),
      offsetFromBottom: (_scroller, id) => {
        scrolledTo.push(id);
        return 0;
      },
    },
  };
}

/** What the marker server holds, and the statuses its next answers fail with. */
type Markers = {
  readonly home?: string;
  readonly notifications?: string;
  /** The version of every marker read; 1 unless said. */
  readonly version?: number;
  /** When given, a write answers a home marker of this version. */
  readonly written?: number;
  readonly failReads?: number[];
  readonly failWrites?: number[];
};

/** A marker body, as the server answers it. */
function marker(id: string, version = 1): Record<string, unknown> {
  return { last_read_id: id, version, updated_at: '2026-11-12T21:14:05.000Z' };
}

/** The `{ timeline: marker }` answer of what `held` holds. */
function answer({ home, notifications, version }: Markers): Record<string, unknown> {
  return {
    ...(home === undefined ? {} : { home: marker(home, version) }),
    ...(notifications === undefined ? {} : { notifications: marker(notifications, version) }),
  };
}

/** A failure with the next status of `queue`, or undefined when none is left. */
function failure(queue: number[] | undefined): Response | undefined {
  const code = queue?.shift();
  return code === undefined ? undefined : HttpResponse.json({ error: 'no' }, { status: code });
}

/** What the marker server was asked: the timelines of every read, the body of every write. */
type MarkerRequests = { readonly reads: string[][]; readonly writes: unknown[] };

/** Serve the markers, recording what is asked. */
export function serveMarkers(held: Markers = {}): MarkerRequests {
  const reads: string[][] = [];
  const writes: unknown[] = [];
  server.use(
    http.get(MARKERS, ({ request }) => {
      reads.push(new URL(request.url).searchParams.getAll('timeline[]'));
      return failure(held.failReads) ?? HttpResponse.json(answer(held));
    }),
    http.post(MARKERS, async ({ request }) => {
      writes.push(await request.json());
      const { written } = held;
      const taken = written === undefined ? {} : { home: marker('1', written) };
      return failure(held.failWrites) ?? HttpResponse.json(taken);
    }),
  );
  return { reads, writes };
}

/** The `Link` header leading to the page below `last`; none after the final page. */
function linkBelow(last: string | undefined, more: boolean): Record<string, string> {
  return more ? { Link: `<${HOME}?max_id=${String(last)}>; rel="next"` } : {};
}

/**
 * Serve the home timeline as `pages` of ids, newest first, each linking to the
 * next; a `null` page answers 500. Records the `max_id` of every request.
 */
export function serveHomePages(
  pages: readonly (readonly string[] | null)[],
): readonly (string | null)[] {
  const asked: (string | null)[] = [];
  server.use(
    http.get(HOME, ({ request }) => {
      const maxId = new URL(request.url).searchParams.get('max_id');
      const index = asked.push(maxId) - 1;
      const page = pages[index];
      if (page === null || page === undefined) {
        return HttpResponse.json({ error: 'no' }, { status: 500 });
      }
      const headers = linkBelow(page.at(-1), index < pages.length - 1);
      return HttpResponse.json(
        page.map((id) => status(id)),
        { headers },
      );
    }),
  );
  return asked;
}
