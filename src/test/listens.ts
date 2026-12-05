/** A listen for the tests that need one (decision 23). */

import * as v from 'valibot';

import { TEST_DATE, status } from './fixtures';
import { type Scrobble, ScrobbleSchema } from '../api/schemas/scrobble';

/** A listen with id and title from {@link id}, plus the wire fields {@link extras} set. */
export function listen(id: string, extras: Record<string, unknown> = {}): Scrobble {
  return v.parse(ScrobbleSchema, {
    id,
    account: status('s').account,
    title: `track ${id}`,
    created_at: TEST_DATE,
    ...extras,
  });
}
