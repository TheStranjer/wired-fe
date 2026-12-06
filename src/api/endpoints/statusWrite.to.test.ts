/**
 * Tests for the explicit recipients of a create (WFE-476): `to` goes out as
 * the list it is when it has entries, and never as an empty one, which would
 * address nobody.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { type NewStatus, createStatus } from './statusWrite';
import { server } from '../../test/server';
import type { ApiSession } from '../session';

const ORIGIN = 'https://wired.example';
const SESSION: ApiSession = { origin: ORIGIN, token: 'secret' };

/** The body a create of {@link input} sends; the answer is irrelevant here. */
async function bodyOfCreate(input: NewStatus): Promise<unknown> {
  let sent: unknown;
  server.use(
    http.post(`${ORIGIN}/api/v1/statuses`, async ({ request }) => {
      sent = await request.json();
      return HttpResponse.json({}, { status: 500 });
    }),
  );
  await createStatus(SESSION, input, 'key');
  return sent;
}

describe('the recipients of a create', () => {
  it('sends a non-empty `to` list', async () => {
    const body = await bodyOfCreate({ status: 'hi', to: ['lain', 'alice@other.example'] });

    expect(body).toStrictEqual({ status: 'hi', to: ['lain', 'alice@other.example'] });
  });

  it('sends no `to` when the list is empty or unset', async () => {
    await expect(bodyOfCreate({ status: 'hi', to: [] })).resolves.toStrictEqual({ status: 'hi' });
    await expect(bodyOfCreate({ status: 'hi' })).resolves.toStrictEqual({ status: 'hi' });
  });
});
