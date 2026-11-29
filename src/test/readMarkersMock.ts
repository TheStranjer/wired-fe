/**
 * A stand-in for `src/api/matrix/readMarkers` (WFE-377), for the tests that
 * render a room window: the window marks the room read as soon as it shows,
 * and no real request may leave a test. Use it as
 * `vi.mock(import('<path>/api/matrix/readMarkers'), async () => await import('<path>/test/readMarkersMock'))`.
 */
import { vi } from 'vitest';

/** Answers that the markers were sent. */
export const sendReadMarkers = vi.fn(
  async () => await Promise.resolve({ ok: true as const, value: undefined }),
);
