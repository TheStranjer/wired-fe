/**
 * Tests for `/list add` and `/list remove`: the calls they make, the server's
 * refusal for an account not followed, `/as`, and the wrong words.
 */
import { HttpResponse, http } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';

import { command as as } from './defs/as';
import { command as list } from './defs/list';
import { listContext } from '../test/listCommands';
import { LIST_ORIGIN, refuseAdds, serveLists } from '../test/listServer';
import { server } from '../test/server';

let log: string[] = [];

describe('/list add and remove', () => {
  beforeEach(() => {
    log = serveLists();
  });

  it('resolves the handle and changes the membership', async () => {
    const context = listContext();

    await list.run('add Close Friends @bob', context);
    await as.run('bob /list remove Work @bob', context);

    expect(log).toStrictEqual([
      'POST /api/v1/lists/7/accounts {"account_ids":["5"]}',
      'DELETE /api/v1/lists/8/accounts {"account_ids":["5"]}',
    ]);
    expect(context.dispatch).toHaveBeenCalledWith({ type: 'listMembership' });
    expect(context.print).toHaveBeenCalledWith('added @bob to Close Friends');
    expect(context.print).toHaveBeenCalledWith('removed @bob from Work');
  });

  it('shows the server’s 422 for an account not followed', async () => {
    refuseAdds();

    await expect(list.run('add Work @bob', listContext())).resolves.toStrictEqual({
      ok: false,
      message: 'HTTP 422: You are not following them',
    });
  });

  it('says when the handle names nobody', async () => {
    server.use(
      http.get(`${LIST_ORIGIN}/api/v1/accounts/lookup`, () =>
        HttpResponse.json({ error: 'Record not found' }, { status: 404 }),
      ),
    );

    await expect(list.run('add Work @nobody', listContext())).resolves.toStrictEqual({
      ok: false,
      message: 'No account @nobody: HTTP 404: Record not found',
    });
  });

  it.each([
    ['add @bob', 'Usage: /list add <list> @user'],
    ['add', 'Usage: /list add <list> @user'],
    ['remove Work bob', 'Usage: /list remove <list> @user'],
    ['add nothing @bob', 'No list nothing'],
  ])('refuses %j', async (args, message) => {
    await expect(list.run(args, listContext())).resolves.toStrictEqual({ ok: false, message });
  });
});

describe('/as with a command that does not take it', () => {
  it('posts the text as before', async () => {
    const posted: unknown[] = [];
    server.use(
      http.post(`${LIST_ORIGIN}/api/v1/statuses`, async ({ request }) => {
        posted.push(await request.json());
        return HttpResponse.error();
      }),
    );

    await as.run('bob /nope', listContext());

    expect(posted).toMatchObject([{ status: '/nope' }]);
  });
});
