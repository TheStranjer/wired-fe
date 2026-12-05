/**
 * Tests for /accept and /reject: the asker is named by handle, by the label of
 * the request notification or by the selection; no pending request is
 * refused; and only a selected follow request is acted on by their hotkeys.
 * `/as` is in ./accept.as.test.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { command as accept } from './accept';
import { command as reject } from './reject';
import type { AppState } from '../../state/appState';
import { fakeCommandContext } from '../../test/commandContext';
import {
  BOB_WIRE,
  LAIN,
  NOTES_ID,
  ORIGIN,
  REQUEST_KEY,
  fetchedBy,
  requestContext,
  requestSession,
  serveLookup,
  servePages,
  serveRequests,
  wireAccount,
} from '../../test/followRequests';
import { server } from '../../test/server';

/** The session with the selection on bob's request. */
function selected(): AppState {
  return requestSession({ type: 'select', windowId: NOTES_ID, key: REQUEST_KEY });
}

/** The outcome recorded for bob, answered by lain. */
function recorded(outcome: string): unknown {
  return { type: 'followRequestAnswered', accountKey: LAIN.key, accountId: '2', outcome };
}

describe('/accept and /reject', () => {
  it.each([
    [accept, 'authorize', 'accepted'],
    [reject, 'reject', 'rejected'],
  ])('answers by handle, label and selection: $0.name', async (command, action, outcome) => {
    const posted = serveRequests();
    serveLookup(ORIGIN, BOB_WIRE);

    for (const [args, state] of [
      ['@bob', requestSession()],
      ['a1', requestSession()],
      ['', selected()],
    ] as const) {
      const context = requestContext(state);

      await expect(command.run(args, context)).resolves.toStrictEqual({ ok: true });
      expect(context.dispatch).toHaveBeenCalledWith(recorded(outcome));
      expect(context.print).toHaveBeenCalledWith(`${outcome} follow request from @bob`);
    }

    expect(new Set(posted)).toStrictEqual(new Set([`/api/v1/follow_requests/2/${action}`]));
    expect(posted).toHaveLength(3);
  });

  it('refuses when the list holds no request from that account', async () => {
    const posted = serveRequests({ pending: [wireAccount('9', 'eiri')] });

    await expect(accept.run('a1', requestContext())).resolves.toStrictEqual({
      ok: false,
      message: 'No pending follow request from @bob',
    });
    expect(posted).toStrictEqual([]);
  });

  it('reads further pages to find the request', async () => {
    serveRequests();
    servePages([], [BOB_WIRE]);

    await expect(accept.run('a1', requestContext())).resolves.toStrictEqual({ ok: true });
  });

  it('leaves an endless list for the server to judge', async () => {
    const posted = serveRequests();
    let pages = 0;
    server.use(
      http.get(`${ORIGIN}/api/v1/follow_requests`, () => {
        pages += 1;
        return HttpResponse.json([], {
          headers: { link: `<${ORIGIN}/api/v1/follow_requests?max_id=3>; rel="next"` },
        });
      }),
    );

    await expect(accept.run('a1', requestContext())).resolves.toStrictEqual({ ok: true });
    expect(pages).toBe(25);
    expect(posted).toHaveLength(1);
  });

  it('lets a 404 say there is no request, and passes other errors on', async () => {
    serveRequests({ answer: 404 });

    await expect(accept.run('a1', requestContext())).resolves.toStrictEqual({
      ok: false,
      message: 'No pending follow request from @bob',
    });

    serveRequests({ answer: 500 });
    const context = requestContext();

    await expect(reject.run('a1', context)).resolves.toStrictEqual({
      ok: false,
      message: 'HTTP 500: nope',
    });
    expect(context.dispatch).not.toHaveBeenCalled();
  });

  it('reports a list that cannot be read', async () => {
    server.use(
      http.get(`${ORIGIN}/api/v1/follow_requests`, () =>
        HttpResponse.json({ error: 'down' }, { status: 503 }),
      ),
    );

    await expect(accept.run('a1', requestContext())).resolves.toStrictEqual({
      ok: false,
      message: 'HTTP 503: down',
    });
  });

  it('reports a handle the instance does not know', async () => {
    serveLookup(ORIGIN, null);

    await expect(accept.run('@bob', requestContext())).resolves.toStrictEqual({
      ok: false,
      message: 'No account @bob: HTTP 404: Record not found',
    });
  });

  it.each([
    ['', 'Select a follow request first (j/k), or give a label or @handle'],
    ['a0', 'No follow request a0 here'],
    ['bob', 'No follow request bob here'],
  ])('refuses %j, which names no follow request', async (args, message) => {
    await expect(accept.run(args, requestContext())).resolves.toStrictEqual({ ok: false, message });
  });

  it('acts on a selected follow request only, not on another selection', async () => {
    const onPost = requestSession({ type: 'select', windowId: NOTES_ID, key: 'notif:n1' });

    for (const command of [accept, reject]) {
      await expect(command.run('', requestContext(onPost))).resolves.toMatchObject({ ok: false });
    }

    expect(accept.bindings).toStrictEqual([{ mode: 'navigation', chord: 'Shift+y', args: '' }]);
    expect(reject.bindings).toStrictEqual([{ mode: 'navigation', chord: 'Shift+n', args: '' }]);
    expect([accept.usage, accept.summary]).toStrictEqual([
      '/accept [label | @user@host]',
      'Accept a follow request',
    ]);
    expect([reject.usage, reject.summary]).toStrictEqual([
      '/reject [label | @user@host]',
      'Reject a follow request',
    ]);
  });

  it('refuses with nobody signed in, and in a signed-out window', async () => {
    await expect(accept.run('@bob', fakeCommandContext())).resolves.toStrictEqual({
      ok: false,
      message: 'Not logged in. Type /connect',
    });

    const anon = requestSession({
      type: 'windows',
      action: {
        type: 'open',
        ref: { kind: 'home', accountKey: `anon:${ORIGIN}`, target: null },
        title: 'anon',
      },
    });

    await expect(accept.run('@bob', requestContext(anon))).resolves.toMatchObject({ ok: false });
    await expect(
      accept.run('a1', requestContext(fetchedBy(`anon:${ORIGIN}`))),
    ).resolves.toMatchObject({
      ok: false,
    });
  });

  it('falls back to the window account for a line of no known account', async () => {
    serveRequests();
    const context = requestContext(fetchedBy(null));

    await expect(accept.run('a1', context)).resolves.toStrictEqual({ ok: true });
    expect(context.dispatch).toHaveBeenCalledWith(recorded('accepted'));
  });
});
