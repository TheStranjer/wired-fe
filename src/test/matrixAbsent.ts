/**
 * Test wiring for instances without Matrix: a login detects the `matrix`
 * capability first (decision 20), and an instance that serves none answers its
 * well-known with a 404. Register it in a `beforeEach`.
 */
import { HttpResponse, http } from 'msw';

import { server } from './server';

/** Makes every instance answer `/.well-known/matrix/client` with a 404 until a test says otherwise. */
export function matrixAbsent(): void {
  server.use(
    http.get('*/.well-known/matrix/client', () => new HttpResponse(null, { status: 404 })),
  );
}
