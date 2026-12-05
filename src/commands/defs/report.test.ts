/**
 * Tests for `/report`: it opens the dialog for a label, the selection or a
 * handle with the comment prefilled, refuses what it cannot report, works
 * through `/as` (which also runs the offered `/mute` and `/block`) and sends no
 * report itself. Its hotkey is in src/keys/keymap.report.test.ts.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { command as postAs } from './as';
import { command } from './report';
import { accountKey } from '../../accounts/accountStore';
import { status } from '../../test/fixtures';
import { FOREIGN_WIRE, homeContext, ORIGIN } from '../../test/homeWindow';
import { server } from '../../test/server';
import type { CommandContext } from '../types';

const LAIN_KEY = accountKey(ORIGIN, '1');

const POST = status('q', { account: FOREIGN_WIRE });

/** Answers the account lookup with the foreign account, or {@link code}; returns the tokens seen. */
function serveLookup(code = 200): (string | null)[] {
  const tokens: (string | null)[] = [];
  server.use(
    http.get(`${ORIGIN}/api/v1/accounts/lookup`, ({ request }) => {
      tokens.push(request.headers.get('Authorization'));
      return code === 200
        ? HttpResponse.json(FOREIGN_WIRE)
        : HttpResponse.json({ error: 'Boom' }, { status: code });
    }),
  );
  return tokens;
}

/** Answers account actions on the foreign account; returns each with its token. */
function serveActions(): string[] {
  const seen: string[] = [];
  server.use(
    http.post(`${ORIGIN}/api/v1/accounts/2/:action`, ({ request, params }) => {
      seen.push(`${String(params['action'])} ${String(request.headers.get('Authorization'))}`);
      return HttpResponse.json({ id: '2', muting: true, blocking: true });
    }),
  );
  return seen;
}

/** The home context with bob stored beside lain, for `/as`. */
function withBob(): CommandContext {
  const context = homeContext([POST]);
  context.stores.accounts.add({
    origin: ORIGIN,
    accountId: '2000',
    handle: 'bob@wired.example',
    token: 'bob-token',
    refreshToken: null,
    expiresAt: null,
  });
  return context;
}

/** The action that opens the dialog, with the parts a test names. */
function opening(request: Record<string, unknown>): unknown {
  return { type: 'report', request: expect.objectContaining(request) as unknown };
}

describe('/report', () => {
  it('declares its words and the Ctrl+B ! hotkey', () => {
    expect(command.name).toBe('report');
    expect(command.usage).toBe('/report [label|@user] [comment]');
    expect(command.summary).toBe('Report an account to the moderators');
    expect(command.bindings).toStrictEqual([
      { mode: 'insert', chord: 'Ctrl+b !', args: '' },
      { mode: 'navigation', chord: 'Ctrl+b !', args: '' },
    ]);
  });

  it('opens the dialog for a label’s author with the post ticked and the comment', async () => {
    const context = homeContext([POST]);

    await expect(command.run('a0 spam links', context)).resolves.toStrictEqual({ ok: true });

    expect(context.dispatch).toHaveBeenCalledWith(
      opening({
        accountKey: LAIN_KEY,
        account: POST.account,
        posts: [{ status: POST, origin: ORIGIN, checked: true }],
        comment: 'spam links',
      }),
    );
  });

  it('takes the selected post, and cuts a long comment to 1000 characters', async () => {
    const context = homeContext([POST], 'q');

    await command.run(`rude ${'x'.repeat(1200)}`, context);

    expect(context.dispatch).toHaveBeenCalledWith(opening({ comment: `rude ${'x'.repeat(995)}` }));
  });

  it('reports a handle with no post ticked', async () => {
    serveLookup();
    const context = homeContext([POST]);

    await command.run('@smiling@wired.example bots', context);

    expect(context.dispatch).toHaveBeenCalledWith(
      opening({ posts: [{ status: POST, origin: ORIGIN, checked: false }], comment: 'bots' }),
    );
  });

  it('refuses nothing selected and yourself', async () => {
    const own = homeContext([status('mine')]);

    const nothing = await command.run('', homeContext([POST]));
    const self = await command.run('a0', own);

    expect(nothing.ok).toBe(false);
    expect(self.ok).toBe(false);
    expect(own.dispatch).not.toHaveBeenCalled();
  });
});

describe('/as … /report', () => {
  it('reports a label or a handle from that account, looked up with its token', async () => {
    const tokens = serveLookup();
    const context = withBob();
    const bob = accountKey(ORIGIN, '2000');

    await postAs.run('bob /report a0 hi', context);
    await postAs.run('bob /report @smiling@wired.example', context);

    expect(context.dispatch).toHaveBeenNthCalledWith(
      1,
      opening({ accountKey: bob, comment: 'hi' }),
    );
    expect(context.dispatch).toHaveBeenNthCalledWith(2, opening({ accountKey: bob, comment: '' }));
    expect(tokens).toStrictEqual(['Bearer bob-token', 'Bearer bob-token']);
  });

  it('refuses a label or handle that names nothing', async () => {
    serveLookup(500);
    const context = withBob();

    const label = await postAs.run('bob /report z9', context);
    const handle = await postAs.run('bob /report @nobody@wired.example', context);

    expect([label.ok, handle.ok]).toStrictEqual([false, false]);
    expect(context.dispatch).not.toHaveBeenCalled();
  });

  it('mutes and blocks as that account instead of posting the line', async () => {
    serveLookup();
    const seen = serveActions();
    const context = withBob();

    await postAs.run('bob /mute @smiling@wired.example', context);
    await postAs.run('bob /block a0', context);

    expect(seen).toStrictEqual(['mute Bearer bob-token', 'block Bearer bob-token']);
  });
});
