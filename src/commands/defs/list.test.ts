/**
 * Tests for `/lists` and the `/list` forms that manage whole lists: open, new,
 * rename and the delete that only asks, with their refusals and `/as`.
 */
import { HttpResponse, http } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';

import { command as as } from './as';
import { command as list } from './list';
import { command as lists } from './lists';
import { keyOf } from '../../test/accountWindows';
import { listContext } from '../../test/listCommands';
import { KEPT_LISTS, LIST_ORIGIN, serveLists } from '../../test/listServer';
import { server } from '../../test/server';
import type { CommandContext } from '../types';

const [KEPT_FRIENDS] = KEPT_LISTS;

/** The context of a session with a window already showing the list 7. */
function showingFriends(): CommandContext {
  const context = listContext();
  const window = {
    id: 'shown',
    ref: { kind: 'list' as const, accountKey: keyOf(1), target: '7' },
    title: 'list · Close Friends',
    unread: 0,
    highlight: false,
    display: {},
  };
  return {
    ...context,
    windows: { ...context.windows, windows: [...context.windows.windows, window] },
  };
}

/** What nobody gets without signing in. */
const NOT_LOGGED_IN = { ok: false, message: 'Not logged in. Type /connect' };

let log: string[] = [];

/** Serves the stand-in lists, with a fresh log. */
function serve(): void {
  log = serveLists();
}

describe('/lists', () => {
  it('opens the active account’s lists window', async () => {
    const context = listContext();

    await expect(lists.run('', context)).resolves.toStrictEqual({ ok: true });

    expect(context.dispatchWindows).toHaveBeenCalledWith({
      type: 'open',
      ref: { kind: 'lists', accountKey: keyOf(1), target: null },
      title: 'lists',
    });
  });

  it('opens another account’s behind /as, titled with who it is', async () => {
    const context = listContext();

    await as.run('bob /lists', context);

    expect(context.dispatchWindows).toHaveBeenCalledWith({
      type: 'open',
      ref: { kind: 'lists', accountKey: keyOf(2), target: null },
      title: 'lists/bob',
    });
  });

  it('refuses when nobody is signed in, and is on Ctrl+B l', async () => {
    const context = listContext();
    const state = { ...context.state, activeAccountKey: null };

    await expect(lists.run('', { ...context, state })).resolves.toStrictEqual(NOT_LOGGED_IN);
    expect(lists.bindings?.map((binding) => binding.chord)).toStrictEqual(['Ctrl+b l', 'Ctrl+b l']);
    expect(lists.usage).toBe('/lists [--in <placement>]');
    expect(lists.summary).toBe('Show your lists and manage them');
  });
});

describe('/list opening', () => {
  beforeEach(serve);

  it.each(['close friends', 'open 7', '"Close Friends"'])('opens %j', async (args) => {
    const context = listContext();

    await expect(list.run(args, context)).resolves.toStrictEqual({ ok: true });

    expect(context.dispatchWindows).toHaveBeenCalledWith({
      type: 'open',
      ref: { kind: 'list', accountKey: keyOf(1), target: '7' },
      title: 'list · Close Friends',
    });
    expect(context.dispatch).toHaveBeenCalledWith({
      type: 'lists',
      accountKey: keyOf(1),
      lists: KEPT_LISTS,
    });
  });

  it.each([
    ['', 'Usage: /list <title|id>'],
    ['open', 'Usage: /list open <list>'],
    ['nothing', 'No list nothing'],
    ['open "no such"', 'No list no such'],
  ])('refuses %j', async (args, message) => {
    await expect(list.run(args, listContext())).resolves.toStrictEqual({ ok: false, message });
  });

  it.each(['x', 'new x', 'delete x', 'rename x y', 'add x @bob'])(
    'passes on why the lists could not be read for %j',
    async (args) => {
      server.use(
        http.get(`${LIST_ORIGIN}/api/v1/lists`, () =>
          HttpResponse.json({ error: 'down' }, { status: 500 }),
        ),
      );

      await expect(list.run(args, listContext())).resolves.toStrictEqual({
        ok: false,
        message: 'HTTP 500: down',
      });
    },
  );

  it('needs an account', async () => {
    const context = listContext();
    const state = { ...context.state, activeAccountKey: null };

    await expect(list.run('work', { ...context, state })).resolves.toStrictEqual(NOT_LOGGED_IN);
    expect(list.summary).toContain('timeline');
    expect(list.usage).toContain('/list rename <list> <title>');
  });
});

describe('/list new', () => {
  beforeEach(serve);

  it('makes a list, with a replies policy when given', async () => {
    const context = listContext();

    await list.run('new Night Owls', context);
    await list.run('new "Day" --replies NONE', context);

    expect(log).toStrictEqual([
      'POST /api/v1/lists {"title":"Night Owls"}',
      'POST /api/v1/lists {"title":"Day","replies_policy":"none"}',
    ]);
    expect(context.print).toHaveBeenCalledWith('made the list Night Owls');
  });

  it.each([
    ['new', 'Usage: /list new <title>'],
    ['new x --replies all', '--replies takes followed|list|none'],
    ['new x --replies', '--replies takes followed|list|none'],
  ])('refuses %j', async (args, message) => {
    await expect(list.run(args, listContext())).resolves.toStrictEqual({ ok: false, message });
  });

  it('passes on a refused create', async () => {
    server.use(
      http.post(`${LIST_ORIGIN}/api/v1/lists`, () =>
        HttpResponse.json({ error: 'Too many' }, { status: 422 }),
      ),
    );

    await expect(list.run('new Kin', listContext())).resolves.toStrictEqual({
      ok: false,
      message: 'HTTP 422: Too many',
    });
  });
});

describe('/list rename', () => {
  beforeEach(serve);

  it.each(['Close Friends Kin', '"Close Friends" "Kin"', '7 Kin'])(
    'reads %j, renames and retitles the open window',
    async (words) => {
      const context = showingFriends();

      await expect(list.run(`rename ${words}`, context)).resolves.toStrictEqual({ ok: true });

      expect(log).toStrictEqual(['PUT /api/v1/lists/7 {"title":"Kin"}']);
      expect(context.dispatchWindows).toHaveBeenCalledWith({
        type: 'retitle',
        id: 'shown',
        title: 'list · Kin',
      });
      expect(context.print).toHaveBeenCalledWith('renamed the list Close Friends to Kin');
    },
  );

  it.each([
    ['rename Work', 'Usage: /list rename <list> <title>'],
    ['rename no such list', 'No list no such list'],
    ['rename "no such" x', 'No list "no such" x'],
  ])('refuses %j', async (args, message) => {
    await expect(list.run(args, listContext())).resolves.toStrictEqual({ ok: false, message });
  });

  it('passes on a refused rename', async () => {
    server.use(
      http.put(`${LIST_ORIGIN}/api/v1/lists/8`, () =>
        HttpResponse.json({ error: 'Title is taken' }, { status: 422 }),
      ),
    );

    await expect(list.run('rename Work Kin', listContext())).resolves.toStrictEqual({
      ok: false,
      message: 'HTTP 422: Title is taken',
    });
  });
});

describe('/list delete', () => {
  beforeEach(serve);

  it('only asks, as the account /as names', async () => {
    const context = listContext();

    await as.run('bob /list delete Close Friends', context);

    expect(context.dispatch).toHaveBeenCalledWith({
      type: 'askListDelete',
      ask: { accountKey: keyOf(2), list: KEPT_FRIENDS },
    });
    expect(log).toStrictEqual([]);
  });

  it.each([
    ['delete', 'Usage: /list delete <list>'],
    ['delete nothing', 'No list nothing'],
  ])('refuses %j', async (args, message) => {
    await expect(list.run(args, listContext())).resolves.toStrictEqual({ ok: false, message });
  });
});
