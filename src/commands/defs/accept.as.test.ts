/**
 * Tests for `/as` with the follow request commands: the named account
 * answers, a labelled asker is looked up again on its instance, and any other
 * slash text is still posted.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { command as postAs } from './as';
import {
  ALICE,
  LAIN,
  OTHER_ORIGIN,
  fetchedBy,
  requestContext,
  serveLookup,
  serveRequests,
  wireAccount,
} from '../../test/followRequests';
import { server } from '../../test/server';

describe('/as with the follow request commands', () => {
  it('answers a handle as the named account', async () => {
    serveLookup(OTHER_ORIGIN, wireAccount('7', 'bob'));
    const posted = serveRequests({ origin: OTHER_ORIGIN, pending: [wireAccount('7', 'bob')] });
    const context = requestContext();

    await expect(postAs.run('2 /accept @bob', context)).resolves.toStrictEqual({ ok: true });

    expect(posted).toStrictEqual(['/api/v1/follow_requests/7/authorize']);
    expect(context.dispatch).toHaveBeenCalledWith({
      type: 'followRequestAnswered',
      accountKey: ALICE.key,
      accountId: '7',
      outcome: 'accepted',
    });
  });

  it.each([
    [LAIN.key, 'wired.example'],
    ['https://gone.example#3', 'other.example'],
  ])('looks a labelled asker of %s up again on that account', async (fetcher, host) => {
    const asker = wireAccount('7', 'bob@wired.example');
    const asked = serveLookup(OTHER_ORIGIN, asker);
    serveRequests({ origin: OTHER_ORIGIN, pending: [asker] });

    await expect(
      postAs.run('2 /reject a1', requestContext(fetchedBy(fetcher))),
    ).resolves.toStrictEqual({ ok: true });

    expect(asked).toStrictEqual([`bob@${host}`]);
  });

  it('posts any other slash text as before', async () => {
    let body: unknown = null;
    server.use(
      http.post(`${OTHER_ORIGIN}/api/v1/statuses`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ error: 'stop here' }, { status: 422 });
      }),
    );

    await expect(postAs.run('2 /fav a1', requestContext())).resolves.toStrictEqual({
      ok: false,
      message: 'HTTP 422: stop here',
    });

    expect(body).toMatchObject({ status: '/fav a1' });
  });
});
